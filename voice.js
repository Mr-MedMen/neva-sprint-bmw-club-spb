// The game socket relays descriptions. Audio stays on the WebRTC links.
function waitForCandidates(pc) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise(resolve => {
    const timer = setTimeout(finish, 4200);
    function finish() {
      clearTimeout(timer);
      pc.removeEventListener('icegatheringstatechange', changed);
      resolve();
    }
    function changed() {
      if (pc.iceGatheringState === 'complete') finish();
    }
    pc.addEventListener('icegatheringstatechange', changed);
  });
}

function micError(error) {
  if (error?.name === 'NotAllowedError') return 'Разрешите микрофон для этой страницы в настройках браузера.';
  if (error?.name === 'NotFoundError') return 'Микрофон не найден.';
  if (error?.name === 'NotReadableError') return 'Микрофон недоступен. Проверьте устройство и разрешения.';
  return 'Не удалось включить микрофон.';
}

export function createVoice(send, update = () => {}) {
  const secure = globalThis.isSecureContext === true;
  const supported = typeof globalThis.RTCPeerConnection === 'function' &&
    typeof navigator.mediaDevices?.getUserMedia === 'function';
  const links = new Map();
  let local = null;
  let stream = null;
  let busy = false;
  let epoch = 0;
  let error = '';

  function state() {
    const roster = [...links.values()];
    const peers = roster.filter(link => link.pc.connectionState === 'connected' ||
      ['connected', 'completed'].includes(link.pc.iceConnectionState)).length;
    const failed = roster.some(link => link.failed);
    const blocked = roster.some(link => link.blocked);
    let status = 'Голос выключен';
    if (!local) status = 'Голос доступен участникам комнаты';
    else if (!secure) status = 'Для микрофона с телефона нужен доверенный HTTPS. На ПК используйте локальный адрес приложения.';
    else if (!supported) status = 'Этот браузер не поддерживает голосовой чат';
    else if (error) status = error;
    else if (busy) status = 'Подтвердите доступ к микрофону';
    else if (blocked) status = 'Браузер блокирует звук. Проверьте разрешение на воспроизведение звука для игры.';
    else if (stream) {
      if (failed) status = 'Не все участники доступны по голосу. Попробуйте выключить и снова включить голос.';
      else if (peers) status = 'Голос включён · собеседников: ' + peers;
      else if (roster.length) status = 'Соединяем голосовой чат…';
      else status = 'Голос включён · ждём собеседников';
    }
    return {active: !!stream, busy, secure, supported, status, peers, blocked};
  }

  function notify() {
    update(state());
  }

  function emit(op, data = {}) {
    send({t: 'voice', op, ...data});
  }

  function closeLink(id) {
    const link = links.get(id);
    if (!link) return;
    links.delete(id);
    link.pc.ontrack = link.pc.onconnectionstatechange = link.pc.oniceconnectionstatechange = null;
    link.pc.close();
    link.audio.pause();
    link.audio.srcObject = null;
    link.audio.remove();
  }

  function stop(tellRoom) {
    epoch++;
    const active = !!stream;
    busy = false;
    for (const id of links.keys()) closeLink(id);
    const mic = stream;
    stream = null;
    mic?.getTracks().forEach(track => track.stop());
    if (tellRoom && active) {
      try { emit('off'); } catch { /* The socket may have closed already. */ }
    }
  }

  function leave() {
    stop(true);
    local = null;
    error = '';
    notify();
  }

  function disconnect() {
    stop(false);
    local = null;
    error = '';
    notify();
  }

  function join(id) {
    stop(false);
    local = id;
    error = '';
    notify();
  }

  async function play(link) {
    const audio = link.audio;
    if (!audio.srcObject) return;
    try {
      await audio.play();
      link.blocked = false;
    } catch (e) {
      link.blocked = e?.name === 'NotAllowedError';
    }
    notify();
  }

  async function toggle() {
    if (!local || !secure || !supported) return notify();
    if (stream || busy) {
      stop(true);
      error = '';
      return notify();
    }
    const version = ++epoch;
    busy = true;
    error = '';
    notify();
    try {
      const acquired = await navigator.mediaDevices.getUserMedia({
        audio: {echoCancellation: true, noiseSuppression: true, autoGainControl: true}, video: false
      });
      if (version !== epoch) {
        acquired.getTracks().forEach(track => track.stop());
        return;
      }
      stream = acquired;
      for (const track of acquired.getAudioTracks()) track.addEventListener('ended', () => {
        if (stream !== acquired) return;
        stop(true);
        error = 'Микрофон отключён. Включите голос заново.';
        notify();
      }, {once: true});
      emit('on');
    } catch (e) {
      if (version === epoch) {
        stop(false);
        error = micError(e);
        notify();
      }
    } finally {
      if (version === epoch) {
        busy = false;
        notify();
      }
    }
  }

  function fail(id, link) {
    if (links.get(id) !== link) return;
    link.failed = true;
    notify();
  }

  function member(id, key) {
    const pc = new RTCPeerConnection({iceServers: []});
    const audio = document.createElement('audio');
    audio.autoplay = true;
    audio.playsInline = true;
    audio.hidden = true;
    audio.dataset.nevaVoice = id;
    document.body.append(audio);
    const link = {pc, audio, key, failed: false, blocked: false};
    links.set(id, link);
    for (const track of stream.getAudioTracks()) pc.addTrack(track, stream);
    pc.ontrack = e => {
      if (links.get(id) !== link || e.track.kind !== 'audio') return;
      audio.srcObject = e.streams[0] || new MediaStream([e.track]);
      void play(link);
    };
    pc.onconnectionstatechange = pc.oniceconnectionstatechange = () => {
      if (links.get(id) !== link) return;
      link.failed = pc.connectionState === 'failed' || pc.iceConnectionState === 'failed';
      notify();
    };
    return link;
  }

  async function describe(id, link, type) {
    const {pc} = link;
    const offer = type === 'offer' ? await pc.createOffer() : await pc.createAnswer();
    if (links.get(id) !== link) return;
    await pc.setLocalDescription(offer);
    await waitForCandidates(pc);
    if (links.get(id) !== link || !pc.localDescription) return;
    emit(type, {to: id, key: link.key, sdp: pc.localDescription.sdp});
  }

  function updateMembers(roster) {
    const members = new Map(roster.filter(p => p.id !== local).map(p => [p.id, p.key]));
    for (const [id, link] of links) if (members.get(id) !== link.key) closeLink(id);
    for (const [id, key] of members) {
      if (links.has(id)) continue;
      let link;
      try {
        link = member(id, key);
      } catch {
        closeLink(id);
        error = 'Не удалось создать голосовое соединение. Выключите и снова включите голос.';
        continue;
      }
      // An ordered pair of IDs produces a single offer, including on simultaneous join.
      if (local < id) void describe(id, link, 'offer').catch(() => fail(id, link));
    }
    notify();
  }

  async function receive(msg) {
    if (!local || !stream || msg?.t !== 'voice') return;
    if (msg.op === 'members' && Array.isArray(msg.members)) {
      updateMembers(msg.members);
      return;
    }
    const id = msg.sender;
    const link = links.get(id);
    if (!link || link.key !== msg.senderKey || typeof msg.sdp !== 'string') return;
    const {pc} = link;
    try {
      if (msg.op === 'offer' && id < local && pc.signalingState === 'stable') {
        await pc.setRemoteDescription({type: 'offer', sdp: msg.sdp});
        if (links.get(id) === link) await describe(id, link, 'answer');
      } else if (msg.op === 'answer' && id > local && pc.signalingState === 'have-local-offer') {
        await pc.setRemoteDescription({type: 'answer', sdp: msg.sdp});
      }
    } catch {
      fail(id, link);
    }
  }

  globalThis.addEventListener('pagehide', leave);
  return {state, join, leave, disconnect, toggle, receive};
}

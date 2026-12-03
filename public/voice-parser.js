// Turns spoken text into remote actions. Pure function: easy to test.
// Returns {actions:[{key?,app?,link?,repeat?}], say:'confirmation'} or null.
(function (root) {
  const NUM = { zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,to:2,too:2,for:4,won:1 };
  const APPS = {
    netflix:  { link: 'https://www.netflix.com/browse', search: q => 'https://www.netflix.com/search?q=' + q },
    youtube:  { link: 'https://www.youtube.com', search: q => 'https://www.youtube.com/results?search_query=' + q },
    prime:    { link: 'https://app.primevideo.com', search: q => 'https://app.primevideo.com/search?phrase=' + q },
    tcl:      { link: 'intent:#Intent;package=com.tcl.tvchannel;end', search: q => 'intent:#Intent;package=com.tcl.tvchannel;end' },
    photos:   { link: 'intent:#Intent;package=com.google.android.apps.photos;end', search: q => 'intent:#Intent;package=com.google.android.apps.photos;end' },
    spotify:  { link: 'https://open.spotify.com', search: q => 'https://open.spotify.com/search/' + q },
    playstore:{ link: 'market://search?q=', search: q => 'market://search?q=' + q },
    disney:   { link: 'https://www.disneyplus.com', search: q => 'https://www.disneyplus.com/search?q=' + q },
  };
  const APP_ALIAS = { 'tcl channels':'tcl','google photos':'photos','photos':'photos','tcl channel':'tcl','play store':'playstore','google play':'playstore', 'prime video':'prime', 'amazon':'prime', 'amazon prime':'prime', 'disney plus':'disney', 'disney+':'disney', 'you tube':'youtube' };

  function toNum(s) { if (/^\d+$/.test(s)) return +s; return NUM[s] !== undefined ? NUM[s] : null; }
  function appName(s) {
    s = s.trim();
    for (const k in APP_ALIAS) if (s.includes(k)) return APP_ALIAS[k];
    for (const k in APPS) if (s.includes(k)) return k;
    return null;
  }

  function parse(raw) {
    let t = (raw || '').toLowerCase().replace(/[.,!?]/g, ' ').replace(/\s+/g, ' ').trim();
    t = t.replace(/^(hey |ok |okay )?(tv|tcl|remote)[ ,]+/, '').replace(/^please /, '').replace(/ please$/, '');
    if (!t) return null;
    let m;

    // search "<q>" on <app>  |  search for <q>
    if ((m = t.match(/^(?:search|find|look up|play)(?: for)? (.+?)(?: (?:on|in) ([a-z+ ]+))?$/))) {
      const app = m[2] ? appName(m[2]) : 'youtube';
      const isPlayOnly = /^play /.test(t) && !m[2];
      if (!isPlayOnly && app && m[1]) {
        const q = encodeURIComponent(m[1].trim());
        return { actions: [{ link: APPS[app].search(q) }], say: `Searching ${app} for ${m[1].trim()}` };
      }
    }
    // open/launch/start/go to <app>
    if ((m = t.match(/^(?:open|launch|start|go to|switch to|watch)\s+(.+)$/))) {
      const app = appName(m[1]);
      if (app) return { actions: [{ link: APPS[app].link }], say: 'Opening ' + app };
      if ((m = m[1].match(/^hdmi ?(\w+)$/))) { const n = toNum(m[1]); if (n >= 1 && n <= 4) return { actions: [{ key: 'TV_INPUT_HDMI_' + n }], say: 'HDMI ' + n }; }
    }
    if ((m = t.match(/^(?:hdmi|input) ?(\w+)$/)) && toNum(m[1]) >= 1 && toNum(m[1]) <= 4) return { actions: [{ key: 'TV_INPUT_HDMI_' + toNum(m[1]) }], say: 'HDMI ' + toNum(m[1]) };
    if ((m = t.match(/^(?:go to |switch to |open )?(netflix|youtube|prime|disney|spotify|tcl|photos)$/))) return { actions: [{ link: APPS[m[1]].link }], say: 'Opening ' + m[1] };

    // channel <number>
    if ((m = t.match(/^(?:go to |switch to |change to )?channel (\w+(?: \w+)?)$/)) && !/^(up|down)$/.test(m[1])) {
      const digits = m[1].split(' ').map(toNum);
      if (digits.every(d => d !== null && d <= 9) ) return { actions: digits.map(d => ({ key: String(d) })).concat([{ key: 'ENTER' }]), say: 'Channel ' + digits.join('') };
      const n = toNum(m[1]); if (n !== null) return { actions: String(n).split('').map(d => ({ key: d })).concat([{ key: 'ENTER' }]), say: 'Channel ' + n };
    }
    if (/^(next channel|channel up|channel plus)$/.test(t)) return { actions: [{ key: 'CHANNEL_UP' }], say: 'Channel up' };
    if (/^(previous channel|last channel|channel down|channel minus)$/.test(t)) return { actions: [{ key: 'CHANNEL_DOWN' }], say: 'Channel down' };

    // repeatable: volume / directions
    const rep = (key, say, rx) => { const mm = t.match(rx); if (!mm) return null; const n = mm[1] ? Math.min(toNum(mm[1]) || 1, 30) : 1; return { actions: [{ key, repeat: n }], say: say + (n > 1 ? ' ×' + n : '') }; };
    let r;
    if ((r = rep('VOLUME_UP', 'Volume up', /^(?:volume up|louder|increase volume|turn it up|raise volume|volume plus)(?: (?:by )?(\w+))?$/))) return r;
    if ((r = rep('VOLUME_DOWN', 'Volume down', /^(?:volume down|quieter|lower|decrease volume|turn it down|reduce volume|volume minus|lower volume)(?: (?:by )?(\w+))?$/))) return r;
    if ((r = rep('DPAD_UP', 'Up', /^(?:go |move |scroll )?up(?: (\w+)(?: times)?)?$/))) return r;
    if ((r = rep('DPAD_DOWN', 'Down', /^(?:go |move |scroll )?down(?: (\w+)(?: times)?)?$/))) return r;
    if ((r = rep('DPAD_LEFT', 'Left', /^(?:go |move )?left(?: (\w+)(?: times)?)?$/))) return r;
    if ((r = rep('DPAD_RIGHT', 'Right', /^(?:go |move )?right(?: (\w+)(?: times)?)?$/))) return r;
    if ((m = t.match(/^(?:set )?volume (?:to )?(\d{1,3})$/))) return null; // absolute volume not supported by protocol

    const SIMPLE = [
      [/^(mute|unmute|silence|toggle mute)$/, 'VOLUME_MUTE', 'Mute'],
      [/^(ok|okay|select|enter|confirm|click|choose|press ok)$/, 'DPAD_CENTER', 'OK'],
      [/^(home|go home|home screen|home button)$/, 'HOME', 'Home'],
      [/^(back|go back|previous screen|return)$/, 'BACK', 'Back'],
      [/^(menu|options)$/, 'MENU', 'Menu'],
      [/^(settings|open settings)$/, 'SETTINGS', 'Settings'],
      [/^(info|information|show info)$/, 'INFO', 'Info'],
      [/^(guide|tv guide|program guide)$/, 'GUIDE', 'Guide'],
      [/^(input|source|change input|switch input|inputs)$/, 'TV_INPUT', 'Input'],
      [/^(play|pause|resume|continue|play pause|stop playing|pause it|play it)$/, 'MEDIA_PLAY_PAUSE', 'Play/Pause'],
      [/^(stop)$/, 'MEDIA_STOP', 'Stop'],
      [/^(rewind|go back fast|backward)$/, 'MEDIA_REWIND', 'Rewind'],
      [/^(fast forward|forward|skip ahead)$/, 'MEDIA_FAST_FORWARD', 'Fast forward'],
      [/^(next|next track|next episode|skip)$/, 'MEDIA_NEXT', 'Next'],
      [/^(previous|previous track|previous episode)$/, 'MEDIA_PREVIOUS', 'Previous'],
      [/^(power|power off|turn off|turn off tv|turn off the tv|switch off|shut down|power on|turn on|turn on tv|turn on the tv|wake up|standby)$/, 'POWER', 'Power'],
      [/^(assistant|google assistant|voice assistant|hey google)$/, 'VOICE_ASSIST', 'TV assistant'],
    ];
    for (const [rx, key, say] of SIMPLE) if (rx.test(t)) return { actions: [{ key }], say };

    // bare digits: "five", "1 2 3"
    if (/^(?:\w+ ?)+$/.test(t)) {
      const parts = t.split(' ');
      if (parts.length <= 4 && parts.every(p => { const n = toNum(p); return n !== null && n <= 9 && /^(\d|zero|one|two|three|four|five|six|seven|eight|nine)$/.test(p); }))
        return { actions: parts.map(p => ({ key: String(toNum(p)) })), say: 'Digits ' + parts.map(toNum).join('') };
    }
    return null;
  }

  const api = { parse, APPS };
  if (typeof module !== 'undefined') module.exports = api; else root.VoiceParser = api;
})(typeof window !== 'undefined' ? window : globalThis);

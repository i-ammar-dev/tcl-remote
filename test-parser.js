const {parse}=require('./public/voice-parser.js');
const T=[['Volume up',['VOLUME_UP',1]],['volume up 5',['VOLUME_UP',5]],['turn it down',['VOLUME_DOWN',1]],['Mute',['VOLUME_MUTE']],['Open Netflix',['link']],['launch YouTube',['link']],
['search for cats on youtube',['link']],['search for dune',['link']],['channel 7',['7','ENTER']],['channel twelve',null],['channel up',['CHANNEL_UP']],['go to hdmi 2',['TV_INPUT_HDMI_2']],['hdmi two',['TV_INPUT_HDMI_2']],
['hey tv pause',['MEDIA_PLAY_PAUSE']],['up three',['DPAD_UP',3]],['ok',['DPAD_CENTER']],['power off',['POWER']],['home',['HOME']],['blah blah',null],['play',['MEDIA_PLAY_PAUSE']],['fast forward',['MEDIA_FAST_FORWARD']],['open disney plus',['link']]];
let bad=0;for(const [s,exp] of T){const r=parse(s);let ok;
 if(exp===null)ok=r===null;else if(!r)ok=false;else if(exp[0]==='link')ok=!!r.actions[0].link;else ok=r.actions[0].key===exp[0]&&(exp[1]===undefined||exp[1]==='ENTER'||(r.actions[0].repeat||1)===exp[1])&&(exp[1]!=='ENTER'||r.actions[1].key==='ENTER');
 if(!ok){bad++;console.log('FAIL',s,JSON.stringify(r));}}
console.log(bad?bad+' failed':'all '+T.length+' passed');process.exit(bad?1:0);

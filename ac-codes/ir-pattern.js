'use strict';

function rawToPattern(text) {
  const values=String(text).trim().split(/[\s,]+/).filter(Boolean).map(Number);
  if(values.length<2||values.length%2||values.some((n)=>!Number.isSafeInteger(n)||n<=0||n>100000))throw new TypeError('Raw code must contain alternating positive mark/space microseconds');
  return values;
}

function prontoToPattern(text) {
  const words=String(text).trim().split(/[\s,]+/).filter(Boolean).map((x)=>{
    if(!/^(?:0x)?[0-9a-f]{1,4}$/i.test(x))throw new TypeError('Invalid Pronto hex word');
    return Number.parseInt(x.replace(/^0x/i,''),16);
  });
  if(words.length<4||words[0]!==0)throw new TypeError('Only Pronto learned-code format 0000 is supported');
  const total=words[2]+words[3],unit=words[1]*0.241246;
  if(!words[1]||total<1||total>2048||words.length!==4+2*total)throw new TypeError('Pronto word count does not match intro/repeat pair counts');
  const pattern=words.slice(4).map((n)=>Math.round(n*unit));
  if(pattern.some((n)=>n<=0||n>100000))throw new TypeError('Pronto timing is outside supported range');
  return { frequency:Math.round(1000000/unit), pattern };
}

function lircSpaceEncoded(code,{prefix=0x804,prefixBits=12,codeBits=8,headerMark=4576,headerSpace=4377,mark=647,oneSpace=1595,zeroSpace=475,trailingMark=651,gap=59834}={}) {
  if(!Number.isInteger(code)||code<0||code>=(1<<codeBits)||!Number.isInteger(prefix)||prefix<0||prefix>=(1<<prefixBits))throw new RangeError('LIRC code or prefix does not fit its declared bits');
  const bits=(value,count)=>Array.from({length:count},(_,i)=>(value>>(count-i-1))&1);
  const pattern=[headerMark,headerSpace];
  for(const bit of [...bits(prefix,prefixBits),...bits(code,codeBits)])pattern.push(mark,bit?oneSpace:zeroSpace);
  pattern.push(trailingMark,gap);
  return pattern;
}

module.exports={rawToPattern,prontoToPattern,lircSpaceEncoded};

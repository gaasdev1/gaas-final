// Existing structural suites isolate visual leaves. Actual V11 geometry and
// lifecycle are exercised separately in brand-motion.test.cjs.
const React=require('react');
const leaf=name=>props=>React.createElement('span',{'data-brand':name,'data-state':props.state},props.children);
module.exports={PlayRelay:leaf('relay'),VaultSeal:leaf('vault'),MatchWordmark:leaf('match')};

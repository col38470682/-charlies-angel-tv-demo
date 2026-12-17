// Reference state model for a single live; no production wallet or public API.
export function createLive(names) {
  return {stats:Object.fromEntries(names.map(n=>[n,{gifts:0,followers:0,coins:0}])),followed:new Set(),credited:new Set(),notifications:[],communications:true,vote:null};
}
export function follow(s,viewer,recipient) {
  if(viewer===recipient||!Object.hasOwn(s.stats,recipient)||s.followed.has(viewer+':'+recipient))return false;
  const key=viewer+':'+recipient;s.followed.add(key);
  if(!s.credited.has(key)){s.credited.add(key);s.stats[recipient].followers++;s.notifications.push({recipient,viewer,type:'follow'});}
  return true;
}
export function unfollow(s,viewer,recipient){return s.followed.delete(viewer+':'+recipient);}
export function gift(s,recipient,coins,quantity=1) {
  if(!Object.hasOwn(s.stats,recipient)||!Number.isSafeInteger(coins)||coins<=0||!Number.isSafeInteger(quantity)||quantity<=0||!Number.isSafeInteger(coins*quantity))throw new Error('Invalid gift');
  s.stats[recipient].gifts+=quantity;s.stats[recipient].coins+=coins*quantity;
}
export function startVote(s){if(s.vote)throw new Error('Vote active');s.vote={prior:s.communications,tallies:Object.fromEntries(Object.keys(s.stats).map(n=>[n,0])),voters:new Set()};s.communications=false;}
export function castVote(s,viewer,recipient){if(!s.vote||s.vote.voters.has(viewer)||!Object.hasOwn(s.vote.tallies,recipient))return false;s.vote.voters.add(viewer);s.vote.tallies[recipient]++;return true;}
export function endVote(s){if(!s.vote)return null;const {prior,tallies}=s.vote;s.vote=null;s.communications=prior;return tallies;}

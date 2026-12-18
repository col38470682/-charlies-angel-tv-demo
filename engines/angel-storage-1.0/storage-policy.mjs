// Angel Storage Engine 1.0 — pure planning functions; no recording or provider calls.
// All entitlement, consent, bitrate and audience inputs must be verified server-side.
const integer = (n,min=0,max=Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n)&&n>=min&&n<=max;
const fail = (code) => { throw new Error(code); };
const check = (x,c) => { if(!x)fail(c); };
export const modes = Object.freeze(['local','cloud','hybrid']);
export function estimateStorage({mode,seconds,videoBitsPerSecond,audioBitsPerSecond,finalBitsPerSecond=0,retentionDays}){
  check(modes.includes(mode),'INVALID_MODE');
  check(integer(seconds,1,86400)&&integer(retentionDays,1,365),'INVALID_DURATION');
  check(Array.isArray(videoBitsPerSecond)&&videoBitsPerSecond.length>=1&&videoBitsPerSecond.length<=4&&videoBitsPerSecond.every(n=>integer(n,1,100000000))&&integer(audioBitsPerSecond,0,1000000)&&integer(finalBitsPerSecond,0,100000000),'INVALID_BITRATE');
  // 10% planning allowance for container and metadata; not a hard media size bound.
  const bytes=bps=>Math.ceil(seconds*bps*1.1/8);
  const sources=bytes(videoBitsPerSecond.reduce((a,b)=>a+b,0)+audioBitsPerSecond);
  const final=bytes(finalBitsPerSecond);
  check(mode!=='hybrid'||final>0,'FINAL_BITRATE_REQUIRED');
  return Object.freeze({mode,sourceBytes:sources,localBytes:mode==='cloud'?0:sources+(mode==='hybrid'?final:0),
    cloudBytes:mode==='local'?0:mode==='cloud'?sources+final:final,
    cloudTrackSeconds:mode==='cloud'?seconds*(videoBitsPerSecond.length+(audioBitsPerSecond>0?1:0)):0,
    retentionDays,providerCaptureEnabled:false,estimateOnly:true});
}
export function assessPlan({estimate,entitlement,usage,consentVerified,shieldVerified,providerBudgetVerified}){
  check(estimate?.estimateOnly===true&&modes.includes(estimate.mode),'INVALID_ESTIMATE');
  check(entitlement?.active===true&&Array.isArray(entitlement.modes)&&entitlement.modes.includes(estimate.mode),'MODE_NOT_ENTITLED');
  check(integer(entitlement.maxRetentionDays,1,365)&&estimate.retentionDays<=entitlement.maxRetentionDays,'RETENTION_LIMIT');
  const limits=['cloudBytes','cloudTrackSeconds'];
  for(const k of limits){
    check(integer(entitlement[k])&&integer(usage?.[k])&&integer(estimate[k]),'INVALID_QUOTA');
    check(usage[k]<=entitlement[k]&&estimate[k]<=entitlement[k]-usage[k],'QUOTA_EXCEEDED');
  }
  const blockers=['CAPTURE_NOT_INTEGRATED'];
  if(consentVerified!==true)blockers.push('CONSENT_UNVERIFIED');
  if(shieldVerified!==true)blockers.push('SHIELD_UNVERIFIED');
  if(estimate.mode==='cloud'&&providerBudgetVerified!==true)blockers.push('PROVIDER_BUDGET_UNVERIFIED');
  return {planAccepted:true,captureAllowed:false,blockers};
}
// Estimate a shared institution's consumption without charging storage per student.
export function estimateInstitution({days,secondsPerDay,videoBitsPerSecond,audioBitsPerSecond,finalBitsPerSecond,mode,retentionDays,averageViewers,viewerBitsPerSecond}){
  check(integer(days,1,31)&&integer(averageViewers,0,100000)&&integer(viewerBitsPerSecond,0,100000000),'INVALID_INSTITUTION_INPUT');
  const daily=estimateStorage({mode,seconds:secondsPerDay,videoBitsPerSecond,audioBitsPerSecond,finalBitsPerSecond,retentionDays});
  return {recordedSeconds:secondsPerDay*days,cloudBytesCreated:daily.cloudBytes*days,cloudTrackSeconds:daily.cloudTrackSeconds*days,
    participantSeconds:secondsPerDay*days*(averageViewers+1),
    downstreamBytesEstimate:Math.ceil(secondsPerDay*days*averageViewers*viewerBitsPerSecond/8),
    estimateOnly:true};
}

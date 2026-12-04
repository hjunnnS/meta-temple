/** Existing trial points fund the remaining four of five construction milestones. */
export function pagodaProgress(total:number,goal:number){
 const ratio=Number.isFinite(total)&&Number.isFinite(goal)&&goal>0?Math.max(0,Math.min(1,total/goal)):0;
 const phase=Math.min(4,Math.floor(ratio*4));
 return{phase,percent:(phase+1)*20,remainingPercent:80-phase*20,complete:phase===4,nextPercent:phase===4?100:(phase+2)*20,nextFunding:phase===4?goal:Math.ceil(goal*(phase+1)/4)};
}

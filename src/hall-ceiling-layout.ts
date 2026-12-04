/** Public communal lanterns, separate from outdoor/personal installation IDs. */
export const hallCeiling={wireY:5.90,bodyY:5.24,radius:.40,bodyTop:.32,tagBottom:-.69,front:31.2,rows:10,rowPitch:1.15,columnPitch:1.05} as const;
export function ceilingClearHalfWidth(z:number){return 1.8+Math.max(0,z-37)*.70;}
export function hallCeilingLanterns(){
 const slots:{id:string;position:readonly[number,number,number];colour:number;row:number}[]=[];
 for(let row=0;row<hallCeiling.rows;row++)for(const side of[-1,1])for(let col=0;col<10;col++){
  const x=side*(2.6+col*hallCeiling.columnPitch),z=hallCeiling.front+row*hallCeiling.rowPitch;
  if(Math.abs(x)-hallCeiling.radius<ceilingClearHalfWidth(z))continue;
  slots.push({id:`common:daeung-ceiling:${row}:${side}:${col}`,position:[x,hallCeiling.bodyY,z],colour:(row+col)%9===0?2:(row+col)%2,row});
 }
 return slots;
}

// Pure camera framing for a 960-wide arena. The previous high route tracked
// almost directly beneath the fighters (38 units), making the ground drop
// while their feet hardly rose on screen. Keep a deliberate 100–118 unit
// visible ascent; never change simulation altitude, timing, hitboxes or meter.
export function skyFrame(h:number,low:number,altitude:number,previous:number,high:boolean,overhead:number,head:number){
  const lag=Math.min(118,Math.max(102,h*.21))
  const goal=high?Math.max(0,low-lag):0
  const vertical=Math.max(0,Math.min(low+6,previous+(goal-previous)*(goal<previous?.48:.32)))
  // The highest head must fit below the HUD even when the actors separate,
  // the viewport changes during a wall break, or one reaches the ground.
  const limit=h*.548/(head+Math.max(0,altitude-vertical,overhead))
  return {vertical,limit,lag}
}

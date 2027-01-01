// Local arena coordinates, one pass behind the fighters. Keep the unobstructed
// combat lane and let walls, foot shadows and the breakaway decks stay legible.
export function landmark(c:CanvasRenderingContext2D,volume:number,y:number,time:number,pan:number,fade=1){
 if(volume<0||fade<=0)return
 const wash=['#074c70','#113f50','#a93008','#493984','#11584a','#515771','#234292'][volume]
 c.save()
 c.globalAlpha*=fade
 c.fillStyle=wash+'59'
 c.fillRect(-80,-40,1120,y+40)
 c.translate(-pan*18,y)
 const dark='#151429',lit=['#ffc378','#9cffee','#ff9843','#feca87','#ffd7df','#f1edff','#93dfff'][volume]
 function polygon(color:string,...pts:number[]){
   c.fillStyle=color;c.beginPath();c.moveTo(pts[0],pts[1])
   for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1])
   c.closePath();c.fill()
 }
 function arc(x:number,h:number,r:number,color:string,w:number){
   c.beginPath();c.arc(x,h,r,0,Math.PI*2);c.strokeStyle=color;c.lineWidth=w;c.stroke()
 }
 c.globalAlpha*=.8
 if(volume===0){
   // Ferry junks, stitched paper sails and a reflected light path.
   for(const x of [120,790,930]){
     c.save();c.translate(x,-44+3*Math.sin(time+x));c.scale(x===930?.6:1,1)
     polygon(dark,-130,-28,124,-40,83,-3,-81,0)
     polygon(dark,-4,-270,3,-270,4,-19,-5,-20)
     for(let i=0;i<5;i++){
       const h=-248+i*36,w=43+i*12
       polygon(i%2?'#b37057':'#d18863',-w,h+11,43,h,56,h+32,-w-5,h+45)
       polygon(lit,-w,h+11,43,h,35,h+4,-w,h+14)
     }
     c.restore()
   }
 }else if(volume===1){
   for(let i=0;i<16;i++){
     const x=i*68-26,k=(i*73)%200+80
     polygon('#103451ac',x-32,0,x-42,-k,x+17,-k-86,x+36,-k+10,x+16,0)
     polygon('#64cfcba3',x-42,-k,x+17,-k-86,x+4,-k+65)
     polygon(lit,x-42,-k,x+17,-k-86,x-39,-k+5)
   }
 }else if(volume===2){
   for(const x of [117,798]){
     arc(x,-157,100,dark,32);arc(x,-157,84,lit,6)
     c.save();c.translate(x,-157);c.rotate(time*.09)
     for(let j=0;j<12;j++){
       c.rotate(Math.PI/6)
       c.fillStyle=dark;c.fillRect(-11,-133,22,32);c.fillRect(-5,-89,10,89)
     }
     c.restore()
     for(let i=0;i<3;i++){
       c.fillStyle=i===1?lit:'#ea5527';c.fillRect(x-29+i*18,-83,15,81)
     }
   }
 }else if(volume===3){
   for(const x of [135,485,839]){
     c.save();c.translate(x,x===485?-325:-235);c.rotate(Math.sin(time*.62+x)*.06)
     c.fillStyle=dark;c.fillRect(-6,-450,12,458)
     arc(0,4,21,lit,5)
     polygon(dark,-84,128,-59,85,-44,19,0,0,44,19,59,85,84,128)
     polygon(lit,-83,125,83,125,72,116,-72,116)
     polygon(lit,0,33,18,68,0,92,-18,68)
     c.restore()
   }
 }else if(volume===4){
   c.fillStyle='#164f5cbf';c.fillRect(-80,-104,1120,104)
   for(let i=0;i<14;i++){
     const x=i*81-17,h=-37-i*23%64+Math.sin(time+i)*3
     polygon('#13283f',x-56,h,x-8,h-10,x+61,h+1,x-17,h+10)
     for(const j of [-1,1,0])polygon(j?'#e6859e':lit,x,h,x+j*39-10,h-28,x+j*42,h-44,x+j*39+11,h-17)
   }
 }else if(volume===5){
   for(const x of [72,226,708,864]){
     const h=x%5*19-118
     polygon(dark,x-12,-520,x+93,-520,x+93,h+6,x-12,h)
     polygon('#f8e4b9',x,-520,x+82,-520,x+82,h,x,h-8)
     for(let i=0;i<6;i++){
       const a=x+12+i*10
       polygon('#32263c',a,h-230,a+4,h-217,a+6,h-35-(13*i)%47,a,h-27-(11*i)%43)
     }
     c.fillStyle='#af3853';c.fillRect(x+14,h-44,19,19)
   }
 }else{
   arc(482,-192,173,lit,4);arc(482,-192,161,'#e1effba0',1)
   for(let j=0;j<4;j++){
     const h=-128+j*35
     c.beginPath();c.moveTo(-80,h)
     for(let i=0;i<11;i++){
       const x=i*116-80+Math.sin(time*.81+j)*14
       c.quadraticCurveTo(x+62,h-8,x+98,h-58+j*9)
       c.lineTo(x+116,h)
     }
     c.lineTo(1080,0);c.lineTo(-80,0);c.fillStyle=['#486caa','#315789','#272f5e',dark][j];c.fill()
     c.lineWidth=3;c.strokeStyle=lit;c.stroke()
   }
 }
 c.restore()
}

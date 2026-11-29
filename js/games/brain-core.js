// Deterministic projectile simulation (logical units, fixed time step).
export const CUP_LEVELS=[{x:245,y:370,w:76},{x:302,y:300,w:65},{x:224,y:235,w:64},{x:301,y:335,w:59,wall:[165,205,15,195]},{x:265,y:170,w:58,wall:[155,200,18,200]},{x:285,y:285,w:50,wall:[190,255,15,145]},{x:320,y:205,w:48,wall:[150,235,25,165]},{x:277,y:160,w:43,wall:[190,190,18,210]}];
export function launch(angle,power){const rad=angle*Math.PI/180;return {x:42,y:365,vx:power*Math.cos(rad),vy:-power*Math.sin(rad),done:false,hit:false};}
export function stepBall(b,l,dt=1/120){if(b.done)return b;const oldY=b.y;b.vy+=330*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;const r=7;
 if(l.wall){const [x,y,w,h]=l.wall;if(b.x+r>x&&b.x-r<x+w&&b.y+r>y&&b.y-r<y+h){b.done=true;return b;}}
 if(b.vy>0&&oldY<=l.y&&b.y>=l.y&&Math.abs(b.x-l.x)<=l.w/2-r){b.hit=true;b.done=true;return b;}
 if(b.y>420||b.x>365||b.x<-15||b.y<-1300)b.done=true;return b;}
export function path(angle,power,l){const b=launch(angle,power),pts=[];for(let i=0;i<1200&&!b.done;i++){stepBall(b,l);if(i%7===0)pts.push([b.x,b.y]);}return {pts,hit:b.hit};}
export function pairs(n,rng=Math.random){const a=Array.from({length:n*2},(_,i)=>i%n);for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}

// Landmarks in the original 302 × 270 buck artwork: hip, knee/hock and hoof.
const limbs=[
  [[47,171],[21,208],[10,264],-1,32,0],
  [[66,171],[43,208],[73,264],-1,58,.5],
  [[159,171],[158,210],[155,264],1,154,.25],
  [[178,171],[178,215],[184,264],1,182,.75],
];
const angle=(x,y)=>Math.atan2(y,x)*180/Math.PI;
export function walk(legs,distance,weight){
  // During the contact portion, heel movement cancels horizontal body travel.
  const stride=73,contact=.64;
  legs.forEach((leg,i)=>{
    const [hip,knee,hoof,bend,neutral,offset]=limbs[i];
    const phase=((distance/stride+offset)%1+1)%1;
    let advance=1-phase/contact,lift=0;
    if(phase>=contact){
      const swing=(phase-contact)/(1-contact);
      advance=swing*swing*(3-2*swing);
      lift=15*Math.sin(swing*Math.PI)**2;
    }
    const x=hoof[0]+weight*(neutral+(advance-.5)*contact*stride-hoof[0]);
    const y=hoof[1]-weight*lift,dx=x-hip[0],dy=y-hip[1];
    const upper=Math.hypot(knee[0]-hip[0],knee[1]-hip[1]),lower=Math.hypot(hoof[0]-knee[0],hoof[1]-knee[1]);
    const reach=Math.hypot(dx,dy),stretch=Math.max(1,reach/(upper+lower));
    const a=upper*stretch,b=lower*stretch;
    const along=(a*a-b*b+reach*reach)/(2*reach),side=bend*Math.sqrt(Math.max(0,a*a-along*along));
    const kx=hip[0]+(along*dx+side*dy)/reach,ky=hip[1]+(along*dy-side*dx)/reach;
    const thigh=angle(kx-hip[0],ky-hip[1])-angle(knee[0]-hip[0],knee[1]-hip[1]);
    const shin=angle(x-kx,y-ky)-angle(hoof[0]-knee[0],hoof[1]-knee[1]);
    leg.style.transform='rotate('+thigh+'deg) scale('+stretch+')';
    leg.lastElementChild.style.transform='rotate('+(shin-thigh)+'deg)';
    leg.dataset.contact=String(phase<contact||weight===0);
  });
}

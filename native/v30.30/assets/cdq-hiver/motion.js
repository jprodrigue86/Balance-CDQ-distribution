/* CDQ • Scène de Noël. Le canevas est transparent et n'intercepte aucun geste.
   La durée du cycle est de 24 secondes. opts.time fige une image pour l'export. */
(function (win) {
  'use strict';
  const {PI, cos, sin, abs, min, max, floor, round, sqrt, hypot, atan2} = Math;
  const tau = 2 * PI;
  const unit = n => min(1, max(0, n));
  const ramp = n => (n = unit(n), n * n * (3 - 2 * n));
  const between = (x, a, b) => ramp((x - a) / (b - a));
  const mix = (a, b, t) => a + (b - a) * t;
  const interval = (t, a, b, c, d) => between(t, a, b) * (1 - between(t, c, d));
  const cache = new Map();
  const outline = d => {
    if (!cache.has(d)) cache.set(d, new Path2D(d));
    return cache.get(d);
  };
  // Découpe des deux dessins CDQ, avant toute mise à l'échelle.
  function part(image, path, light) {
    const el = document.createElement('canvas');
    el.width = image.naturalWidth;
    el.height = image.naturalHeight;
    const c = el.getContext('2d');
    c.clip(outline(path));
    c.drawImage(image, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    const g = c.createLinearGradient(0, 0, el.width * .45, el.height);
    g.addColorStop(0, 'rgba(255,232,170,' + light + ')');
    g.addColorStop(.55, 'rgba(246,139,70,.09)');
    g.addColorStop(1, 'rgba(62,79,137,.19)');
    c.fillStyle = g;
    c.fillRect(0, 0, el.width, el.height);
    // Liseré des surfaces exposées à la lumière du ciel.
    const rim = document.createElement('canvas');
    rim.width = el.width; rim.height = el.height;
    const rc = rim.getContext('2d');
    rc.drawImage(image,0,0);
    rc.globalCompositeOperation = 'source-in';
    rc.fillStyle = '#ffde92'; rc.fillRect(0,0,el.width,el.height);
    rc.globalCompositeOperation = 'destination-out';
    rc.drawImage(image,1,3);
    c.globalAlpha = .75;
    c.drawImage(rim,0,0);
    return el;
  }
  function artwork(b, s) {
    return {
      torso: part(b, 'M8 90L170 91Q194 94 204 119Q213 170 167 181Q126 185 94 165Q69 184 34 164L28 141L15 179L7 161Z', .23),
      skull: part(b, 'M186 0H302V119H249L226 88L207 70Z', .28),
      neck: part(b, 'M149 99L207 82L222 69L239 81L252 99Q231 136 201 165Q150 182 149 99Z', .2),
      thigh: part(b, 'M33 123Q63 90 86 135Q96 148 58 192Q45 205 35 195Q23 170 33 123Z', .15),
      coach: part(s, 'M0 0H149L148 95L163 89L180 108L197 127L185 166L124 194H0Z', .15),
      driver: part(s, 'M47 68L78 6L123 15L143 54L128 83L142 104L121 126L94 99L48 78Z', .2),
      arm: part(s, 'M66 64L89 55L109 67L151 54L154 85L106 96L77 84Z', .18)
    };
  }
  function theatre(ctx, images) {
    const c = ctx;
    const begin = (x, y, a = 0, sx = 1, sy = sx) => {
      c.save(); c.translate(x, y);
      if (a) c.rotate(a);
      if (sx !== 1 || sy !== 1) c.scale(sx, sy);
    };
    function shape(path, color, stroke, width = 1) {
      const p = typeof path === 'string' ? outline(path) : path;
      if (color) { c.fillStyle = color; c.fill(p); }
      if (stroke) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke(p); }
    }
    function oval(x, y, rx, ry, color, a = 0) {
      c.beginPath();
      c.ellipse(x, y, rx, ry, a, 0, tau);
      c.fillStyle = color; c.fill();
    }
    function line(x, y, x1, y1, width, color) {
      c.beginPath(); c.moveTo(x, y); c.lineTo(x1, y1);
      c.strokeStyle = color; c.lineWidth = width; c.stroke();
    }
    function bone(x, y, x1, y1, w, w1, color, rim) {
      const length = hypot(x1 - x, y1 - y);
      begin(x, y, atan2(y1 - y, x1 - x));
      c.beginPath();
      c.moveTo(0, -w); c.lineTo(length, -w1);
      c.arc(length, 0, w1, -PI/2, PI/2);
      c.lineTo(0, w); c.arc(0, 0, w, PI/2, 1.5 * PI);
      c.closePath(); c.fillStyle = color; c.fill();
      if (rim) line(0, -w*.85, length, -w1*.83, 1.9, rim);
      c.restore();
    }
    function soft(x, y, rx, ry, center, edge) {
      begin(x, y, 0, rx, ry);
      const glow = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      glow.addColorStop(0, center); glow.addColorStop(1, edge);
      oval(0, 0, 1, 1, glow);
      c.restore();
    }
    // N foulées complètes entre les deux arrêts. Pendant l'appui,
    // la position du sabot sur le sol ne dépend plus du mouvement du tronc.
    function walk(d, n, phase, stride) {
      const r = d / stride;
      const k = floor(r + phase);
      const start = k + .6 - phase, end = k + 1 - phase;
      if (r < start) return [stride * (k + .3 - phase - r), 0];
      const a = max(start, 0), b = min(end, n);
      const p = unit((r - a) / max(1e-6, b - a));
      const rest = phase < .9 ? -.10 : .08;
      const from = start < 0 ? rest : start - .3;
      const to = end > n ? n + rest : end + .3;
      return [stride * (mix(from, to, ramp(p)) - r), sin(p * PI) ** 2 * min(1, (b-a)*3)];
    }
    // Les deux segments se rejoignent au genou ou au jarret, même à l'arrêt.
    function leg(x, y, footX, footY, lift, front, near, view) {
      const ankle = footY - 17;
      const dx = footX - x, dy = ankle - y, L = hypot(dx, dy);
      const bend = (front ? 1 : -1) * view * (sqrt(max(15, 55*55 - L*L/4))*.52 + 11*lift);
      const jx = (x+footX)/2 + dy/L*bend;
      const jy = (y+ankle)/2 - dx/L*bend;
      const fur = near ? '#764124' : '#4e2a21';
      const shine = near ? '#d09452' : '#815130';
      const dark = near ? '#4b2c23' : '#36212a';
      bone(x,y,jx,jy,front ? 13 : 17,7,fur,shine);
      if (!front && near && view > .2) {
        begin(x,y,atan2(y-jy,x-jx)+PI/2-.26,view*.87,.83);
        c.drawImage(images.thigh,-61,-145);
        c.restore();
      }
      bone(jx,jy,footX,ankle,6.2,4.6,dark,shine);
      bone(footX,ankle,footX+view*5,footY-6,5.6,5,fur,shine);
      begin(footX,footY,view * lift*.38,.5+view*.5,1);
      shape('M-5 -11L7 -10L15 0L-4 0Z','#241b22','#482e27',1.4);
      line(0,-7,6,-2,1.7,'#ceb497'); c.restore();
    }
    function antlers(x, y, f) {
      begin(x,y,0,f,1);
      const branch = 'M9 1Q50 -8 48 -41M32 -12Q30 -32 36 -42M18 -5Q13 -26 19 -33M44 -24Q57 -31 56 -54';
      shape(branch,null,'#402116',6);
      shape(branch,null,'#c38e56',3);
      shape('M17 -6Q41 -14 47 -34',null,'#ffeaa9',1.8);
      c.restore();
    }
    function face(x, y, head, t) {
      // Vue de face pendant le demi-tour, avec écartement des deux oreilles.
      begin(x,y,head*.09,1);
      for (const f of [-1,1]) {
        antlers(0,-10,f);
        begin(12*f,-4,sin(3*t)*.08,f,1);
        shape('M0 6Q14 -20 37 -19Q29 6 0 6Z','#683a24','#cc975b',2.4);
        shape('M4 1L30 -14L14 0Z','#dba887'); c.restore();
      }
      shape('M-25 -9Q0 -21 25 -9L15 21Q10 46 -11 39L-17 23Z','#885432','#452b26',2.7);
      for (const f of [-1,1]) {
        oval(f*15,7,6,4,'#171422',f*-.46);
        oval(f*15,6,1.7,1.5,'#fff');
        line(f*18,15,f*8,30,3,'#d4a777');
      }
      oval(0,32,14,10,'#f6e6ce'); oval(0,29,10,5.4,'#211824');
      c.restore();
    }
    function carrot(x,y,scale,angle) {
      begin(x,y,angle,scale);
      shape('M-10 0L-27 -13L-16 -3L-31 -4L-17 1L-27 6L-13 4Z','#3f8b49','#346131',2);
      shape('M-12 -7Q8 -6 25 1Q9 5 -11 7Q-18 4 -12 -7Z','#fc7824','#ac3318',1.6);
      shape('M-10 -5L16 0L-8 -1Z','#ffca59');
      c.restore();
    }
    // Une rampe cosinus aux extrémités permet une vitesse constante
    // en cours de route et une accélération nulle à l'arrêt.
    function eased(t, duration) {
      const u = min(duration,max(0,t)), a = .78;
      const edge = x => (x - a/PI * sin(PI*x/a))*.5;
      if (u < a) return edge(u)/(duration-a);
      if (u > duration-a) return 1 - edge(duration-u)/(duration-a);
      return (u - a*.5)/(duration-a);
    }
    function buck(w, h, t, mobile) {
      const s = h * (mobile ? .406 : .386)/266;
      const y = (mobile ? .89 : .94)*h, food = w*.24;
      const start = food+171*s, end = (mobile ? w*.747 : w*.765) - 173*s;
      const distance = (end-start)/s;
      const travel = 8.15;
      const returning = t >= 10.60;
      const p = eased(returning ? t-10.60 : t,travel);
      const x = returning ? mix(end,start,p) : mix(start,end,p);
      const angle = PI * (between(t,9.15,10.60) + between(t,22.45,24));
      const dx = cos(angle), view = abs(dx), depth = abs(sin(angle));
      const flip = dx < 0 ? -1 : 1;
      const n = max(1,round(distance / 198));
      const stride = distance / n;
      const pace = p*n*tau;
      const walking = interval(p,0,.028,.972,1);
      const feed = interval(t,19.15,20.18,20.98,21.94);
      const nibble = interval(t,20.14,20.31,20.73,21.22);
      const chew = interval(t,20.1,20.43,21.82,22.36);
      const watch = interval(t,8.04,8.4,8.76,9.23);
      const lean = interval(t,18.78,19.36,21.71,22.29);
      const drop = 2.9*walking*cos(2*pace) + 1.3*sin(t*tau/3);
      const roll = 2.6*walking*sin(pace);
      const frontY = 149+drop+feed*19+roll, rearY = 148+drop-roll;
      const root = view*.57+.43;
      const headX = 115 + view*(115+49*feed);
      const headY = mix(76+drop+roll+sin(pace*2)*walking*2.75-watch*8,204,feed)+1.2*cos(t*tau*3)*nibble;
      const pitch = 1.132*feed + .045*walking*sin(2*pace-.7) - .12*watch + .036*chew*sin(t*tau*3);
      begin(food,y,0,s);
      soft(-5,0,52,9,'rgba(20,35,85,.54)','rgba(37,59,91,0)');
      carrot(-12,-4,.92,-.26); carrot(-7,-6,1,.15);
      const missing = interval(t,20.47,20.65,23.52,23.93);
      if (missing < 1) carrot(1,-11,1-missing*.87,-.15);
      c.restore();
      begin(x,y,0,s*flip,s);
      soft(-10,1,180*root,18,'rgba(35,42,80,.62)','rgba(65,83,117,0)');
      c.translate(-115,-266);
      const feet = [.18,.43,.68,.93].map((ph,i) => {
        const near = i<2, front = i%2 === 0;
        const [offset, swing] = walk(distance*p,n,ph,stride);
        const lift = swing + (front && near ? .46*sin(PI*lean):0) +
          depth*.38*sin(angle*2+PI*ph)**2;
        const hip = 115+(front ? 59:-60)*view + depth*(near ? -17:17)*flip;
        const fy = (near ? 265:261) - lift*30 - depth*depth*(front ? 0:6);
        const fx = hip+view*(offset+(front ? (near ? 27*lean: -5*lean) : -9));
        if(lift<.8) soft(fx,near ? 266:262,19,4,'rgba(32,35,58,'+(.61*(1-lift))+')','rgba(35,49,70,0)');
        return [hip,front ? frontY : rearY,fx,fy,lift,front,near,view];
      });
      leg(...feet[3]); leg(...feet[2]);
      begin(115,147+drop+feed*6,(frontY-rearY)*view/122,root,1);
      c.drawImage(images.torso,-115,-147);
      c.restore();
      if (view > .25) {
        begin(115-90*view,rearY-23, .07*sin(3*pace)+.30*watch, view,1);
        shape('M-1 0Q-13 13 -9 45Q-24 20 -5 -8Z','#f5debf','#996b49',2);
        c.restore();
      }
      leg(...feet[1]); leg(...feet[0]);
      const shoulder = 115+63*view;
      const throatX = mix(shoulder,headX,.51), throatY = mix(frontY,headY,.51) - 7*feed;
      bone(shoulder,frontY-11,throatX,throatY,27,20,'#714124');
      bone(throatX,throatY,headX,headY,20,14,'#87502d');
      if (view > .2) {
        const len = hypot(shoulder-headX, frontY-headY-11);
        begin(shoulder,frontY-11,atan2(headY-frontY+11,headX-shoulder), len/81,.98);
        c.rotate(.89);
        c.drawImage(images.neck,-179,-139);
        c.restore();
      }
      const profile = between(view,.27,.62);
      if (profile > 0) {
        begin(headX,headY,pitch,.52+.48*view,1);
        c.globalAlpha *= profile;
        const jaw = chew*(1+sin(t*tau*3.0))*2.2;
        begin(14,16,jaw*.055);
        shape('M-3 -1L34 -1Q26 11 6 6Z','#f1d7b9','#633923',1.7);
        c.restore();
        if (t > 20.45 && t < 21.11) {
          const bite = interval(t,20.45,20.54,20.63,21.11);
          carrot(46,16,bite*.59+.01,-.61);
        }
        c.drawImage(images.skull,-230,-76);
        oval(16,-4,3.2,2.4,'#170e14');
        oval(17,-5,1.2,1.2,'#fff');
        c.restore();
      }
      if (profile < 1) {
        c.save(); c.globalAlpha *= 1-profile;
        face(headX,headY,depth,t);
        c.restore();
      }
      c.restore();
    }
    // Quatre poses de galop en suspension, avec flexion des articulations.
    // Chaque point est (genou X,Y, sabot X,Y) par rapport à l'épaule ou à la hanche.
    const fore = [[18,22,0,35],[-5,23,-25,40],[20,6,-2,17],[22,0,49,10]];
    const hind = [[-8,22,17,43],[-24,16,-40,34],[-22,3,-53,6],[-9,16,5,27]];
    function flightLeg(phase, front, near, view) {
      const poses = front ? fore : hind;
      const q = ((phase + (near ? 0 : .16) + (front ? 0 : .1)) % 1)*4;
      const p = floor(q), a = poses[p], b = poses[(p+1)%4];
      const m = ramp(q-p);
      const x = (front ? 22 : -25)*view + (near ? -1:1)*10*(1-view), y = 3;
      const kx = x + mix(a[0],b[0],m)*view, ky = y+mix(a[1],b[1],m);
      const hx = x + mix(a[2],b[2],m)*view, hy = y+mix(a[3],b[3],m);
      const color = near ? '#794228':'#46241d';
      bone(x,y,kx,ky,front ? 7:9,4,color, near ? '#e7ae6c':null);
      line(kx,ky,hx,hy,6.2,color);
      line(hx,hy,hx+5,hy+1,5.4,'#251d25');
    }
    function reindeer(phase, view, i) {
      const cycle = phase*tau, arch = .082*sin(cycle+.5);
      const torso = .53 + .47*view;
      begin(0,0,-.067+arch);
      flightLeg(phase,false,false,view); flightLeg(phase,true,false,view);
      begin(0,0,arch*.44,torso*.40,.46);
      c.drawImage(images.torso,-115,-133);
      c.restore();
      flightLeg(phase,false,true,view); flightLeg(phase,true,true,view);
      const hx = view*46, hy = -22 + 3*sin(cycle-.75);
      bone(21*view,3,hx,hy,15,9,'#89522e','#f6ce80');
      line(hx+2,hy+7,view*32,4,6,'#ffe0af');
      const side = between(view,.17,.52);
      if(side > 0) {
        begin(hx,hy,.08*sin(cycle-.54), .42*torso,.43);
        c.globalAlpha *= side;
        c.drawImage(images.skull,-230,-76);
        if(i===2) oval(49,14,6.7,5.8,'#fa301e');
        c.restore();
      }
      if (side < 1) {
        begin(hx,hy,0,.48);
        c.globalAlpha *= 1-side;
        face(0,0,0,phase);
        c.restore();
      }
      line(17*view,-16,30*view,3,7,'#b4110e');
      oval(24*view,-6,3,3,'#ffe69e');
      line(-12*view,-13,-5*view,15,4,'#942320');
      oval(-6*view,5,2.9,2.9,'#f6c250');
      c.restore();
    }
    function santa(t, view, bank) {
      const slope = .053*sin(t*tau*1.75-.5);
      const side = between(view,.05,.70);
      const f = .61+.39*view;
      begin(0,0,.13 + .18*bank + slope*.55,f,1);
      c.globalAlpha *= .16 + side*.84;
      c.drawImage(images.coach,-93,-96);
      begin(7,8,slope*.81-.105*bank);
      c.drawImage(images.driver,-100,-104);
      begin(-26,-31,-.04+.09*sin(t*tau*1.75-1.10));
      c.drawImage(images.arm,-74,-73);
      c.restore(); c.restore();
      c.restore();
      if (side < 1) {
        begin(0,0,-.09*bank);
        c.globalAlpha *= 1-side;
        oval(0,-45,23,25,'#f6b887');
        shape('M-24 -41Q-19 -15 1 -33Q17 -19 24 -45Q34 -15 -1 -1Q-34 -17 -24 -41Z','#fff1d4','#dab88e',2);
        shape('M-28 -50Q-11 -88 30 -65L43 -53Q16 -61 22 -50Z','#d51f19');
        line(-24,-54,23,-54,9,'#faf4e9');
        oval(38,-54,7,7,'#ffeada');
        for(const d of [-1,1]){
          oval(d*10,-43,2.2,2.6,'#281d23');
          line(d*32,-12,d*37,24,17,'#af0c1e');
          oval(d*28,-7,8,8,'#35151b');
          line(d*44,2,d*40,71,5,'#eab052');
        }
        shape('M-55 2Q0 -14 55 2L40 52Q0 66 -40 52Z','#a10b0b','#f8cd66',5);
        shape('M-37 21Q0 51 37 21M0 34L0 48',null,'#ffb641',4);
        oval(0,24,7,8,'#f8d275');
        c.restore();
      }
      soft(-62*f,13,40,44,'#ffbf47','rgba(255,141,19,0)');
      oval(-62*f,13,6,8,'#fff2ad');
    }
    // Le trajet lointain est plus lent. La boucle du virage est un demi-cercle
    // en profondeur. Les rennes mènent le virage et les patins suivent.
    function path(t,w,h,mobile) {
      const theta = PI * unit((t-4.1)/2.18);
      const incline = sin(theta);
      let u;
      if(t < 4.1) u = .37+(4.1-t)*.088;
      else if(t < 6.28) u = .37 - .061*incline;
      else u = .37 + (t-6.28)*.088 + .009*(t-6.28)**2;
      const depth = (1 - cos(theta))*.5;
      const y = h*(.33-.036*depth + .023*sin((t-5.75)*2) - incline*.092);
      const size = (.00099+.00077*depth)*h*(mobile ? .92:1);
      return {x:w*u, y, theta, bank:incline, size, dx:-cos(theta),
        alpha:interval(t,.15,1.24,11.38,11.98)};
    }
    function trail(t,w,h,mobile) {
      // Semence déterministe pour retrouver exactement le même ciel en export.
      const seed = 101, spawn = 62;
      const step = floor(t*spawn);
      const sweep = new Path2D();
      for(let i=0;i<68;i++) {
        const index = step-i;
        const age = t - index/spawn;
        if (index < 0) break;
        const p = path(index/spawn,w,h,mobile);
        const k = 1 - age/1.12;
        const x = p.x - p.dx * p.size * 71;
        const y = p.y + p.size*38 + h*.072*age*age;
        if(i === 0) sweep.moveTo(x,y);
        else if(i < 42) sweep.lineTo(x,y);
        const jitter = sin(index*seed*2.23);
        const sx = x+h*(.017*age+.002)*cos(index*seed);
        const sy = y+h*(.031*age+.007)*jitter;
        const r = max(.4,h*.0077)*k*(1+.42*cos(index*2.68));
        c.globalAlpha = unit(k*k*p.alpha*(.8+.2*cos(age*17+seed))) ;
        if (i % 3 === 0) soft(sx,sy,5*r,5*r,'#ffd33e','rgba(255,176,24,0)');
        oval(sx,sy,r,r,'#fff0ac');
        if (index%9===0) {
          line(sx-r*2.7,sy,sx+r*2.7,sy,.66*r,'#ffeb95');
          line(sx,sy-r*3.6,sx,sy+r*3.6,.68*r,'#fff5c6');
        }
      }
      c.globalAlpha = .41*interval(t,.15,1.24,11.38,11.98);
      shape(sweep,null,'#f8c251',max(.6,h*.006));
      c.globalAlpha = 1;
    }
    function flight(w,h,t,mobile) {
      const state = path(t,w,h,mobile);
      c.save();
      if(t > .20) {
        trail(t,w,h,mobile);
      }
      c.globalAlpha = state.alpha;
      const rhythm = tau*t*1.75;
      const sign = state.dx<0 ? -1:1;
      const view = abs(state.dx);
      const bank = state.bank;
      const pitch = view*(-.048 + .038*cos((t-5.75)*2) + .015*sin(rhythm-1.2));
      begin(state.x,state.y,sign*pitch,state.size*sign,state.size);
      const team = [];
      for(let i=0;i<3;i++){
        const phase = t*1.75 + [0,.36,.70][i];
        const wave = tau*phase;
        const heading = -cos(state.theta+(.08+.074*i)*bank);
        const x = (157 + i*120 + 4*cos(wave))*heading*sign;
        const y = -12 - 11*i + 7*sin(wave) + (85+i*46)*bank*bank;
        team.push({x,y,phase,heading});
      }
      // Légère détente des traits à la réception des foulées.
      for (const d of [-1,1]) {
        let startX=36*view, startY=-12+4*d+5*sin(rhythm-1.02);
        for(const {x,y,phase,heading} of team) {
          const endX=x+heading*20*sign, endY=y+6*d;
          const harness = new Path2D();
          harness.moveTo(startX,startY);
          harness.quadraticCurveTo((startX+endX)*.5, (startY+endY)*.5+10+6*sin(tau*phase),endX,endY);
          shape(harness,null,'#551814',4);
          shape(harness,null,'#e8a941',1.7);
          startX=endX; startY=endY;
        }
      }
      begin(-4*view*cos(rhythm-.94),5*sin(rhythm-1.02));
      santa(t,view,bank);
      c.restore();
      team.forEach(({x,y,phase,heading},i)=>{
        const scale = 1+bank*(i*.14);
        begin(x,y,0,scale*sign*(heading < 0 ? -1:1),scale);
        reindeer(phase,abs(heading),i); c.restore();
      });
      c.restore(); c.restore();
    }
    return (w,h,t,mobile) => {
      c.clearRect(0,0,w,h);
      c.lineCap = c.lineJoin = 'round';
      c.imageSmoothingEnabled = true;
      c.imageSmoothingQuality = 'high';
      buck(w,h,(t+.68)%24,mobile);
      flight(w,h,(t+6.57)%12,mobile);
    };
  }

  const active = new WeakMap();
  const artworkCache = new Map();
  function load(base) {
    if (!artworkCache.has(base)) {
      const one = name => new Promise((resolve,reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('CDQ • Dessin introuvable '+name));
        image.src = base + name;
      });
      const ready = Promise.all([one('buck.webp'),one('sleigh.webp')])
        .then(([buck,sleigh])=>artwork(buck,sleigh));
      artworkCache.set(base,{ready,refs:0});
    }
    const item = artworkCache.get(base);
    item.refs++;
    return item.ready;
  }
  function release(base) {
    const item = artworkCache.get(base);
    if (!item) return;
    item.refs--;
    queueMicrotask(()=>{
      if (item.refs === 0 && artworkCache.get(base) === item) artworkCache.delete(base);
      if (!artworkCache.size) cache.clear();
    });
  }
  win.cdqWinterMotion = function cdqWinterMotion(stage, opts = {}) {
    const previous = active.get(stage);
    if (previous) previous();
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden','true');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
    stage.appendChild(canvas);
    const c = canvas.getContext('2d',{alpha:true});
    const reduced = win.matchMedia('(prefers-reduced-motion: reduce)');
    const fixed = Number.isFinite(opts.time);
    let w=0, h=0, ratio=0, id=0, last=null, render=null, disposed=false, visible=true;
    let elapsed = fixed ? ((opts.time % 24)+24)%24 : 0;
    function draw() {
      if (render && w && h) render(w,h,elapsed,opts.mobile ?? w/h < 5.6);
    }
    function play(now) {
      if (disposed) return;
      if (last !== null) elapsed = (elapsed + min(.08,(now-last)/1000)) % 24;
      last = now;
      draw();
      id = win.requestAnimationFrame(play);
    }
    function update() {
      win.cancelAnimationFrame(id); last = null;
      if (disposed || !render || !visible || document.hidden || stage.hasAttribute("data-winter-paused") || !w || !h) return;
      draw();
      if (!fixed && !reduced.matches) id = win.requestAnimationFrame(play);
    }
    function resize() {
      const next = min(win.devicePixelRatio || 1, 3);
      if (w === stage.clientWidth && h === stage.clientHeight && next === ratio) return;
      w = stage.clientWidth; h = stage.clientHeight; ratio = next;
      canvas.width = round(w*ratio); canvas.height = round(h*ratio);
      if (w && h) c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
      update();
    }
    const resizeWatch = new ResizeObserver(resize);
    const onScreen = new IntersectionObserver(entries=>{
      visible = entries[entries.length-1].isIntersecting; update();
    });
    const pauseWatch = new MutationObserver(update);
    pauseWatch.observe(stage,{attributes:true,attributeFilter:['data-winter-paused']});
    resizeWatch.observe(stage); onScreen.observe(stage);
    win.addEventListener('resize',resize);
    document.addEventListener('visibilitychange',update);
    reduced.addEventListener('change',update);
    resize();
    const base = String(opts.base || '');
    load(base).then(images=>{
      if (disposed) return;
      render = theatre(c,images); update();
      canvas.dataset.ready = 'true';
    }).catch(error=>{
      if (!disposed) { dispose(); console.error(error); }
    });
    function dispose() {
      if (disposed) return;
      disposed=true;
      win.cancelAnimationFrame(id);
      pauseWatch.disconnect();
      resizeWatch.disconnect(); onScreen.disconnect();
      win.removeEventListener('resize',resize);
      document.removeEventListener('visibilitychange',update);
      reduced.removeEventListener('change',update);
      canvas.remove(); canvas.width=0; canvas.height=0; render=null;
      release(base);
      active.delete(stage);
    }
    active.set(stage,dispose);
    return dispose;
  };
})(window);

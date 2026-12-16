const $ = selector => document.querySelector(selector);
const colors = ['#19231d','#f7f0dc','#d5ff58','#ff664d','#3ca6ad','#e6a43b','#c26fd2','#3975ca','#f4f4ef'];

export function openArtworkEditor({type='frame', artwork=null, onSave}) {
  const modal=$('#artModal'),canvas=$('#artCanvas'),ctx=canvas.getContext('2d');
  const title=$('#artTitle'),brush=$('#artBrushSize');
  const strokes=[];let activeStroke=null,color=colors[0],tool='marker',baseImage=null;
  canvas.width=576;canvas.height=384;title.value=artwork?.title||'';
  $('#artModeName').textContent=type==='graffiti'?'GRAFFITO · SFONDO TRASPARENTE':'QUADRO · TELA AVORIO';
  function background(){
    ctx.clearRect(0,0,canvas.width,canvas.height);
    if(type==='frame'){
      ctx.fillStyle='#f7f0dc';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.fillStyle='#ded1b6';
      for(let y=18;y<canvas.height;y+=36)for(let x=14+(y%72?14:0);x<canvas.width;x+=36){ctx.fillRect(x,y,1.5,1.5);}
    }
    if(baseImage)ctx.drawImage(baseImage,0,0,canvas.width,canvas.height);
  }
  function paintStroke(stroke){
    if(stroke.tool==='eraser')ctx.globalCompositeOperation='destination-out';
    else ctx.globalCompositeOperation='source-over';
    ctx.strokeStyle=stroke.color;ctx.fillStyle=stroke.color;ctx.lineWidth=stroke.size;ctx.lineCap='round';ctx.lineJoin='round';
    const points=stroke.points;if(!points.length)return;
    if(stroke.tool==='spray'){
      for(let p=1;p<points.length;p++){
        const [x,y]=points[p],radius=stroke.size*1.1;
        for(let i=0;i<18;i++){
          const angle=(i*2.399963)+p*.37,spread=radius*Math.sqrt(((i*7+p*3)%19)/19);
          ctx.globalAlpha=.35+((i+p)%5)*.11;ctx.beginPath();ctx.arc(x+Math.cos(angle)*spread,y+Math.sin(angle)*spread,Math.max(1,stroke.size*.045),0,Math.PI*2);ctx.fill();
        }
      }
      ctx.globalAlpha=1;
    }else{
      ctx.beginPath();ctx.moveTo(...points[0]);
      if(points.length===1){ctx.lineTo(points[0][0]+.1,points[0][1]);}
      else for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);
      ctx.stroke();
    }
    ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
  }
  function redraw(){background();strokes.forEach(paintStroke);}
  if(artwork?.image){
    baseImage=new Image();baseImage.onload=redraw;baseImage.src=artwork.image;
  }
  redraw();
  document.querySelectorAll('#artColors [data-color]').forEach(button=>{
    button.classList.toggle('selected',button.dataset.color===color);
    button.onclick=()=>{color=button.dataset.color;tool='marker';document.querySelectorAll('#artTools [data-tool]').forEach(b=>b.classList.toggle('selected',b.dataset.tool==='marker'));document.querySelectorAll('#artColors [data-color]').forEach(b=>b.classList.toggle('selected',b===button));};
  });
  document.querySelectorAll('#artTools [data-tool]').forEach(button=>button.onclick=()=>{
    tool=button.dataset.tool;document.querySelectorAll('#artTools [data-tool]').forEach(b=>b.classList.toggle('selected',b===button));
  });
  function point(event){const rect=canvas.getBoundingClientRect();return [(event.clientX-rect.left)*canvas.width/rect.width,(event.clientY-rect.top)*canvas.height/rect.height];}
  canvas.onpointerdown=event=>{event.preventDefault();canvas.setPointerCapture(event.pointerId);activeStroke={tool,color,size:Number(brush.value),points:[point(event)]};strokes.push(activeStroke);redraw();};
  canvas.onpointermove=event=>{if(!activeStroke||!canvas.hasPointerCapture(event.pointerId))return;activeStroke.points.push(point(event));redraw();};
  const finishStroke=()=>{activeStroke=null;};canvas.onpointerup=finishStroke;canvas.onpointercancel=finishStroke;
  $('#artUndo').onclick=()=>{if(strokes.length){strokes.pop();redraw();}};
  $('#artClear').onclick=()=>{strokes.length=0;baseImage=null;redraw();};
  $('#artCancel').onclick=()=>{modal.hidden=true;};
  modal.hidden=false;
  $('#artSave').onclick=()=>{
    const image=type==='frame'?canvas.toDataURL('image/jpeg',.86):canvas.toDataURL('image/png');
    onSave?.({title:title.value.trim()||'Senza titolo',type,image});
    modal.hidden=true;
  };
  requestAnimationFrame(()=>canvas.focus?.());
}

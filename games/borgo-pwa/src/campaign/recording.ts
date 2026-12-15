export type RecordingAudio = {stream:MediaStream; release:()=>void};
export type RecordingFormat = 'screen' | 'landscape' | 'portrait';
export type RecordingOptions = {audio?:RecordingAudio|null; landscape?:boolean; format?:RecordingFormat; filename?:string; onError?:(message:string)=>void};

export function recordingCrop(width:number,height:number,format:RecordingFormat) {
  const aspect=format==='portrait'?9/16:format==='landscape'?16/9:width/height;
  const w=Math.min(width,height*aspect),h=w/aspect;
  return {x:(width-w)/2,y:(height-h)/2,width:w,height:h};
}

// Copy immediately after WebGL draws, before the drawing buffer is cleared.
// The audio tap belongs to the recorder once passed in, including on failure.
export function recordCanvas(canvas:HTMLCanvasElement, caption:()=>{title:string;subtitle:string}, options:RecordingOptions={}) {
  const audio=options.audio;
  let video:MediaStream|null=null, recorder:MediaRecorder|null=null;
  const release=()=>{video?.getTracks().forEach(t=>t.stop());audio?.release();};
  if(typeof MediaRecorder==='undefined' || typeof MediaStream==='undefined' || !canvas.width || !canvas.height) {
    release();return null;
  }
  const output=document.createElement('canvas');
  const format=options.format ?? (options.landscape?'landscape':'screen');
  if(format==='portrait') {
    output.width=canvas.height>=1080?1080:720;output.height=Math.round(output.width*16/9);
  } else if(format==='landscape') {
    const width=canvas.width>=1600 ? 1920 : 1280;
    output.width=width;output.height=Math.round(width*9/16);
  } else {
    output.width=Math.min(1920,canvas.width);output.height=Math.round(output.width*canvas.height/canvas.width);
  }
  const ctx=output.getContext('2d');
  if(!ctx || !output.captureStream){release();return null;}
  try {
    video=output.captureStream(30);
    const stream=new MediaStream([...video.getVideoTracks(),...(audio?.stream.getAudioTracks() ?? [])]);
    const types=['video/webm;codecs=vp8,opus','video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/webm','video/mp4'];
    const mimeType=types.find(t=>MediaRecorder.isTypeSupported(t));
    recorder=new MediaRecorder(stream,mimeType?{mimeType}:undefined);
    const active=recorder, chunks:BlobPart[]=[];
    let stopped=false, failed=false;
    active.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
    active.onerror=()=>{failed=true;options.onError?.('Registrazione interrotta dal browser.');release();};
    active.onstop=()=>{
      release();
      if(failed || !chunks.length)return;
      const blob=new Blob(chunks,{type:active.mimeType}),url=URL.createObjectURL(blob);
      const a=document.createElement('a');a.href=url;
      a.download=(options.filename ?? 'borgo-fuori-onda-trailer')+(active.mimeType.includes('mp4')?'.mp4':'.webm');
      document.body.append(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
    };
    active.start();
    return {
      frame(){
        if(stopped || active.state!=='recording')return;
        const w=output.width,h=output.height;
        // Centre crop for a consistent 16:9 trailer master.
        const crop=recordingCrop(canvas.width,canvas.height,format);
        ctx.drawImage(canvas,crop.x,crop.y,crop.width,crop.height,0,0,w,h);
        const c=caption();
        const portrait=format==='portrait';
        ctx.fillStyle='rgba(15,19,25,.78)';ctx.fillRect(0,h*.77,w,h*.23);
        ctx.fillStyle='#ffcf79';ctx.font='bold '+Math.round(w*(portrait?.044:.025))+'px sans-serif';ctx.fillText(c.title,w*.04,h*.84,w*.92);
        ctx.fillStyle='white';ctx.font=Math.round(w*(portrait?.035:.017))+'px sans-serif';
        const words=c.subtitle.split(' ');let line='', y=h*.90;
        for(const word of words){
          const next=line?line+' '+word:word;
          if(line && ctx.measureText(next).width>w*.92){
            ctx.fillText(line,w*.04,y,w*.92);y+=h*(portrait?.027:.035);line=word;
            if(y>h*.97)break;
          } else line=next;
        }
        if(line && y<=h*.97)ctx.fillText(line,w*.04,y,w*.92);
      },
      stop(){if(stopped)return;stopped=true;if(active.state!=='inactive')active.stop();else release();}
    };
  } catch {
    if(recorder && recorder.state!=='inactive')try{recorder.stop();}catch{/* ignored */}
    release();return null;
  }
}


// Finds your eyes on a separate thread, so the drawing never has to wait for it.
self.exports={};self.module={exports:self.exports};
importScripts('vision_bundle_classic.js');
(()=>{ // kept apart from the names inside the tracker's own code
const V=Object.keys(self.module.exports).length?self.module.exports:self.exports;
let find=null,q=null,tiny=null;
self.onmessage=async e=>{const m=e.data;
  try{
    if(m.start){
      find=await V.FaceDetector.createFromOptions({wasmLoaderPath:'vision_wasm_internal.js',wasmBinaryPath:'vision_wasm_internal.wasm'},
        {baseOptions:{modelAssetPath:'face.tflite',delegate:'CPU'},runningMode:'VIDEO',minDetectionConfidence:.6});
      tiny=new OffscreenCanvas(30,40);q=tiny.getContext('2d',{willReadFrequently:true});self.postMessage({ready:true});return}
    const b=m.pic,t0=performance.now(),d=find.detectForVideo(b,m.t).detections.sort((a,c)=>c.boundingBox.width-a.boundingBox.width)[0];
    const w=b.width>b.height?40:30,h=b.width>b.height?30:40;if(tiny.width!==w||tiny.height!==h){tiny.width=w;tiny.height=h}
    q.drawImage(b,0,0,w,h);const px=q.getImageData(0,0,w,h).data,x=d&&d.boundingBox;
    const box=x&&{x:x.originX/b.width,y:x.originY/b.height,w:x.width/b.width,h:x.height/b.height};b.close();
    self.postMessage({eyes:d&&d.keypoints.slice(0,2).map(k=>({x:k.x,y:k.y})),box,px,w,h,when:m.when,vw:m.vw,vh:m.vh,ms:performance.now()-t0},[px.buffer]);
  }catch(err){self.postMessage({failed:String(err&&err.message||err)})}};
})();

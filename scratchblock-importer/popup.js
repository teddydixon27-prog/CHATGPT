const status=document.getElementById("status");
document.getElementById("insert").addEventListener("click",async()=>{
  status.textContent="Connecting to editor…";
  try{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if(!tab?.id) throw new Error("No active tab.");
    if(!/^https:\/\/(scratch\.mit\.edu\/projects\/|turbowarp\.org\/)/.test(tab.url||"")) throw new Error("Open a Scratch or TurboWarp project first.");
    const response=await chrome.tabs.sendMessage(tab.id,{type:"SBI_INSERT",code:document.getElementById("code").value});
    status.textContent=response?.message||"Request sent.";
  }catch(error){
    status.textContent="Connection failed: "+error.message+". Refresh the editor tab, then reopen this popup. If it continues, reload the extension at chrome://extensions.";
  }
});
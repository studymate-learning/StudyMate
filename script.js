const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const fa = n => new Intl.NumberFormat('en-US').format(n);
const todayISO = () => { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
const prettyDate = value => { if(!value) return 'No date'; const d=new Date(value+'T12:00:00'); return new Intl.DateTimeFormat('en-US',{day:'numeric',month:'long'}).format(d); };
const dateLong = new Intl.DateTimeFormat('en-US',{weekday:'long',day:'numeric',month:'long'}).format(new Date());
$('#todayLabel').textContent = dateLong;

const STORAGE_KEY='studymate-data-v1';
const initialData={tasks:[],events:[],sessions:0};
let data;
try { data=JSON.parse(localStorage.getItem(STORAGE_KEY)) || structuredClone(initialData); }
catch { data=structuredClone(initialData); }
function save(){ localStorage.setItem(STORAGE_KEY,JSON.stringify(data)); renderAll(); }
function toast(message){ const el=$('#toast'); el.textContent=message; el.classList.add('show'); clearTimeout(toast.timer); toast.timer=setTimeout(()=>el.classList.remove('show'),2400); }
function escapeHTML(str){return String(str).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function empty(text){return `<div class="empty-state">${text}</div>`;}
function priorityLabel(p){return ({high:'High',medium:'Medium',low:'Low'})[p]||'Medium';}

function taskMarkup(task){
  return `<div class="task-item ${task.done?'completed':''}">
    <input class="task-check" type="checkbox" data-toggle-task="${task.id}" ${task.done?'checked':''} aria-label="Toggle task status">
    <div class="task-main"><b>${escapeHTML(task.title)}</b><small>${escapeHTML(task.subject)} · Due: ${prettyDate(task.due)}</small></div>
    <span class="priority ${task.priority}">${priorityLabel(task.priority)}</span>
    <div class="task-actions"><button class="mini-btn" data-edit-task="${task.id}" title="Edit">✎</button><button class="mini-btn" data-delete-task="${task.id}" title="Delete">×</button></div>
  </div>`;
}
function eventMarkup(event){
  const d=new Date(event.date+'T12:00:00');
  return `<div class="event-item"><div class="event-date"><b>${fa(d.getDate())}</b>${new Intl.DateTimeFormat('en-US',{month:'short'}).format(d)}</div><div class="event-info"><b>${escapeHTML(event.title)}</b><small>${escapeHTML(event.type)} · ${prettyDate(event.date)}</small></div><span class="event-type">${escapeHTML(event.type)}</span><button class="mini-btn" data-delete-event="${event.id}" title="Delete event">×</button></div>`;
}
function renderTasks(){
  const sorted=[...data.tasks].sort((a,b)=>a.done-b.done || a.due.localeCompare(b.due));
  $('#dashboardTasks').innerHTML=sorted.filter(t=>!t.done).slice(0,4).map(taskMarkup).join('') || empty('No active tasks yet. Add a new task!');
  const q=($('#taskSearch')?.value||'').trim().toLowerCase();
  const filter=$('#taskFilter')?.value||'all';
  const filtered=sorted.filter(t=>(t.title+' '+t.subject).toLowerCase().includes(q) && (filter==='all'||(filter==='done'?t.done:!t.done)));
  $('#allTasks').innerHTML=filtered.map(taskMarkup).join('')||empty('No tasks match your search.');
  $('#navTaskCount').textContent=fa(data.tasks.filter(t=>!t.done).length);
}
function renderEvents(){
  const sorted=[...data.events].sort((a,b)=>a.date.localeCompare(b.date));
  $('#dashboardEvents').innerHTML=sorted.filter(e=>e.date>=todayISO()).slice(0,3).map(eventMarkup).join('')||empty('No upcoming events.');
  $('#allEvents').innerHTML=sorted.map(eventMarkup).join('')||empty('No events added yet.');
}
let chart;
function renderStats(){
  const total=data.tasks.length, done=data.tasks.filter(t=>t.done).length, percent=total?Math.round(done/total*100):0;
  ['statTotal','reportTotal'].forEach(id=>$('#'+id).textContent=fa(total));
  ['statDone','reportDone'].forEach(id=>$('#'+id).textContent=fa(done));
  ['statSessions','reportSessions','focusSessionCount'].forEach(id=>$('#'+id).textContent=fa(data.sessions));
  ['statPercent','reportPercent','ringPercent'].forEach(id=>$('#'+id).textContent=fa(percent)+'%');
  $('#progressRing').style.background=`conic-gradient(var(--blue) ${percent}%, #edf2f8 ${percent}%)`;
  if(chart){chart.data.datasets[0].data=[done,total-done];chart.update();}
}
function renderAll(){renderTasks();renderEvents();renderStats();}
renderAll();

function showView(name){
  $$('.view').forEach(v=>v.classList.toggle('active',v.id===`view-${name}`));
  $$('.nav-link[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===name));
  const names={dashboard:'Dashboard',tasks:'My Tasks',schedule:'Schedule & Exams',focus:'Focus Timer',progress:'Progress Report'};
  $('#pageName').textContent=names[name]||'Dashboard';
  $('#sidebar').classList.remove('open');
  if(name==='progress') setTimeout(initChart,50);
}
$$('[data-view]').forEach(btn=>btn.addEventListener('click',()=>showView(btn.dataset.view)));
$$('[data-go]').forEach(btn=>btn.addEventListener('click',()=>showView(btn.dataset.go)));
$('#menuToggle').addEventListener('click',()=>$('#sidebar').classList.toggle('open'));

function openModal(id){$('#'+id).classList.add('show');}
function closeModals(){$$('.modal-backdrop').forEach(m=>m.classList.remove('show'));}
$$('[data-close-modal]').forEach(b=>b.addEventListener('click',closeModals));
$$('.modal-backdrop').forEach(m=>m.addEventListener('click',e=>{if(e.target===m)closeModals();}));
$$('[data-open-task]').forEach(b=>b.addEventListener('click',()=>openTaskModal()));
function openTaskModal(task=null){
  const form=$('#taskForm');form.reset();$('#taskModalTitle').textContent=task?'Edit Task':'Add a New Task';
  form.elements.due.value=task?.due||todayISO();form.elements.title.value=task?.title||'';form.elements.subject.value=task?.subject||'';form.elements.priority.value=task?.priority||'medium';
  form.dataset.editId=task?.id||'';openModal('taskModal');
}
$('#taskForm').addEventListener('submit',e=>{
  e.preventDefault();const f=e.currentTarget;
  const item={id:f.dataset.editId||crypto.randomUUID(),title:f.elements.title.value.trim(),subject:f.elements.subject.value.trim(),due:f.elements.due.value,priority:f.elements.priority.value,done:false};
  if(f.dataset.editId){const old=data.tasks.find(t=>t.id===f.dataset.editId);item.done=old?.done||false;data.tasks=data.tasks.map(t=>t.id===item.id?item:t);toast('Task updated.');}
  else{data.tasks.push(item);toast('New task saved.');}
  delete f.dataset.editId;closeModals();save();
});
$('#taskSearch').addEventListener('input',renderTasks);
$('#taskFilter').addEventListener('change',renderTasks);

document.addEventListener('change',e=>{
  if(e.target.matches('[data-toggle-task]')){const t=data.tasks.find(x=>x.id===e.target.dataset.toggleTask);if(t){t.done=e.target.checked;save();toast(t.done?'Great job! Task completed.':'Task status updated.');}}
});
document.addEventListener('click',e=>{
  const edit=e.target.closest('[data-edit-task]');if(edit){const t=data.tasks.find(x=>x.id===edit.dataset.editTask);if(t)openTaskModal(t);}
  const del=e.target.closest('[data-delete-task]');if(del&&confirm('Delete this task?')){data.tasks=data.tasks.filter(t=>t.id!==del.dataset.deleteTask);save();toast('Task deleted.');}
  const delEvent=e.target.closest('[data-delete-event]');if(delEvent&&confirm('Delete this event?')){data.events=data.events.filter(x=>x.id!==delEvent.dataset.deleteEvent);save();toast('Event deleted.');}
});

$('#openEventModal').addEventListener('click',()=>{$('#eventForm').reset();$('#eventForm').elements.date.value=todayISO();openModal('eventModal');});
$('#eventForm').addEventListener('submit',e=>{
  e.preventDefault();const f=e.currentTarget;
  data.events.push({id:crypto.randomUUID(),title:f.elements.title.value.trim(),type:f.elements.type.value,date:f.elements.date.value});
  closeModals();save();toast('Event saved.');
});

let timerSeconds=25*60, timerInterval=null, currentMode='Focus';
function paintTimer(){const m=Math.floor(timerSeconds/60),s=timerSeconds%60;$('#timerDisplay').textContent=`${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;}
function stopTimer(){clearInterval(timerInterval);timerInterval=null;$('#timerStart').textContent='Resume';}
function resetTimer(){stopTimer();const tab=$('.timer-tab.active');timerSeconds=Number(tab.dataset.minutes)*60;paintTimer();$('#timerStart').textContent='Start';}
$$('.timer-tab').forEach(tab=>tab.addEventListener('click',()=>{$$('.timer-tab').forEach(t=>t.classList.remove('active'));tab.classList.add('active');currentMode=tab.dataset.mode;$('#timerMode').textContent=currentMode==='Focus'?'Focus Time':currentMode;$('#sessionNote').textContent=currentMode==='Focus'?'Study with focus and minimize distractions.':'Take a break and recharge for your next session.';resetTimer();}));
$('#timerStart').addEventListener('click',()=>{
  if(timerInterval){stopTimer();return;}
  if(timerSeconds<=0)resetTimer();
  $('#timerStart').textContent='Pause';
  timerInterval=setInterval(()=>{
    timerSeconds--;paintTimer();
    if(timerSeconds<=0){stopTimer();if(currentMode==='Focus'){data.sessions++;save();toast('Focus session complete! Great work.');}else toast('Break time is over.');$('#timerStart').textContent='Start Again';}
  },1000);
});
$('#timerReset').addEventListener('click',resetTimer);
paintTimer();

function initChart(){
  const canvas=$('#taskChart');if(!canvas||!window.Chart)return;
  if(chart){chart.destroy();}
  const done=data.tasks.filter(t=>t.done).length;
  chart=new Chart(canvas,{type:'doughnut',data:{labels:['Completed','Remaining'],datasets:[{data:[done,data.tasks.length-done],backgroundColor:['#2563eb','#e7edf6'],borderWidth:0,hoverOffset:5}]},options:{responsive:true,maintainAspectRatio:false,cutout:'72%',plugins:{legend:{position:'bottom',labels:{usePointStyle:true,padding:22,font:{family:'Inter'}}}}}});
}
$('#themeToggle').addEventListener('click',()=>{document.body.classList.toggle('dark');localStorage.setItem('studymate-theme',document.body.classList.contains('dark')?'dark':'light');});
if(localStorage.getItem('studymate-theme')==='dark')document.body.classList.add('dark');

(()=>{
  const D=window.Daylight,$=D.$,pref=(name,value)=>localStorage.setItem(`daylight.${name}`,value);
  $('focusLength').value=localStorage.getItem('daylight.focusMinutes')||25;
  $('breakLength').value=localStorage.getItem('daylight.breakMinutes')||5;
  $('focusValue').textContent=$('focusLength').value+' min';
  $('breakValue').textContent=$('breakLength').value+' min';
  $('soundToggle').checked=localStorage.getItem('daylight.sound')!=='false';
  $('focusLength').oninput=e=>{pref('focusMinutes',e.target.value);$('focusValue').textContent=e.target.value+' min'};
  $('breakLength').oninput=e=>{pref('breakMinutes',e.target.value);$('breakValue').textContent=e.target.value+' min'};
  $('soundToggle').onchange=e=>pref('sound',e.target.checked);
  $('languageChoice').value=localStorage.getItem('daylight.language')||'en';$('languageChoice').onchange=e=>{pref('language',e.target.value);D.applyAccess();D.toast(e.target.value==='tl'?'Wika ay na-update':'Language updated')};$('largeTextToggle').checked=localStorage.getItem('daylight.largeText')==='true';$('contrastToggle').checked=localStorage.getItem('daylight.highContrast')==='true';$('largeTextToggle').onchange=e=>{pref('largeText',e.target.checked);D.applyAccess()};$('contrastToggle').onchange=e=>{pref('highContrast',e.target.checked);D.applyAccess()};
  let installPrompt=null;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;$('installStatus').textContent='Ready to install'});$('installApp').onclick=async()=>{if(!installPrompt){$('installStatus').textContent='If install is unavailable, use your browser menu → Install app or Add to Home Screen.';return}installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;$('installStatus').textContent='Install prompt closed'};if(!('serviceWorker'in navigator))$('installStatus').textContent='Offline support needs localhost or HTTPS.';
  $('export').textContent='↓ Download backup';
  $('export').onclick=D.exportData;
  document.querySelectorAll('.theme').forEach(b=>b.classList.toggle('active',b.dataset.theme===D.getTheme()));

  const dataGroup=$('export').closest('.group');
  dataGroup.insertAdjacentHTML('beforeend','<p class="save-note" role="status">Changes are saved automatically on this device.</p><div class="backup-actions"><button class="btn light" id="restoreBackup">↑ Restore backup</button><input id="backupFile" type="file" accept="application/json,.json" hidden></div><p class="muted">Keyboard: press / or Ctrl/⌘+K to jump to search on planner, journal, and notebook.</p><label class="checkline reminder-setting"><input type="checkbox" id="reminderToggle"> Notify me about tasks due today or overdue</label><p class="muted">Reminders appear while Daylight is open. Notification permission is requested only when you turn this on.</p>');
  const reminder=$('reminderToggle');
  reminder.checked=localStorage.getItem('daylight.remindersEnabled')==='true';
  reminder.onchange=async()=>{
    if(!reminder.checked){pref('remindersEnabled','false');D.stopReminderChecks();D.toast('Task reminders turned off');return}
    if(!('Notification'in window)){reminder.checked=false;return D.toast('Notifications are not supported in this browser')}
    let permission=Notification.permission;
    try{if(permission==='default')permission=await Notification.requestPermission()}catch{permission='denied'}
    if(permission!=='granted'){reminder.checked=false;pref('remindersEnabled','false');return D.toast('Notification permission was not granted')}
    pref('remindersEnabled','true');localStorage.removeItem('daylight.reminderSent');D.startReminderChecks();D.toast('Task reminders turned on')
  };
  $('restoreBackup').onclick=()=>$('backupFile').click();
  $('backupFile').onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    try{
      if(file.size>10*1024*1024)throw new Error('Backup file must be smaller than 10 MB');
      const payload=JSON.parse(await file.text()),data=payload.data||payload,prefs=payload.preferences||{};
      if(!data||typeof data!=='object'||Array.isArray(data))throw new Error('This is not a valid Daylight backup');
        const lists=['tasks','journal','notes','habits','projects','sessions','calculatorHistory','bibleHighlights','bibleNotes','bibleBookmarks','bibleReadingPlan','bibleCanvases'];
      for(const key of lists)if(key in data&&(!Array.isArray(data[key])||data[key].some(item=>!item||typeof item!=='object'||Array.isArray(item))))throw new Error(`Invalid ${key} data`);
        if('bibleStudyCanvas'in data&&(!data.bibleStudyCanvas||typeof data.bibleStudyCanvas!=='object'||Array.isArray(data.bibleStudyCanvas)))throw new Error('Invalid Bible study canvas');
        if('budget'in payload&&(!payload.budget||typeof payload.budget!=='object'||Array.isArray(payload.budget)||!Array.isArray(payload.budget.transactions)||!payload.budget.categoryLimits||typeof payload.budget.categoryLimits!=='object'||('goals'in payload.budget&&!Array.isArray(payload.budget.goals))||('bills'in payload.budget&&!Array.isArray(payload.budget.bills))))throw new Error('Invalid budget data');
      if('calculatorState'in payload&&(!payload.calculatorState||typeof payload.calculatorState!=='object'||Array.isArray(payload.calculatorState)))throw new Error('Invalid calculator state');
      if(!await D.confirmAction('Restore this backup? It will replace the matching Daylight lists and preferences saved on this device.','Restore backup'))return;
        for(const key of lists)if(key in data)D.write(`daylight.${key}`,data[key]);
        if('bibleStudyCanvas'in data)D.write('daylight.bibleStudyCanvas',data.bibleStudyCanvas);
      if('budget'in payload)D.write('daylight.budget',payload.budget);
      if('calculatorState'in payload)D.write('daylight.calculatorState',payload.calculatorState);
      const legacy={theme:payload.theme,focusMinutes:payload.focusMinutes,breakMinutes:payload.breakMinutes,sound:payload.sound};
        for(const key of ['theme','focusMinutes','breakMinutes','sound','remindersEnabled','language','largeText','highContrast','bibleTranslation']){const value=key in prefs?prefs[key]:legacy[key];if(value!==undefined&&value!==null)pref(key,String(value))}
      D.toast('Backup restored. Refresh other open Daylight pages to see the restored data.');setTimeout(()=>location.reload(),500);
    }catch(err){D.toast(err.message||'Could not read this backup')}
    finally{e.target.value=''}
  };
})();

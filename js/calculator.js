(()=>{
  const D=window.Daylight,$=D.$,historyKey='daylight.calculatorHistory',stateKey='daylight.calculatorState';let history=D.read(historyKey,[]),saved=D.read(stateKey,{expression:''}),expression=String(saved?.expression||'');
  const expressionField=$('calcExpression'),resultField=$('calcResult');
  function evaluateExpression(raw){
    const source=raw.replace(/[×]/g,'*').replace(/[÷]/g,'/').replace(/[−]/g,'-').replace(/\s/g,''),tokens=source.match(/(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|[()+\-*/%]/gi)||[];
    if(!source||tokens.join('')!==source)throw new Error('Invalid expression');let at=0;
    const peek=()=>tokens[at],take=()=>tokens[at++];
    function primary(){let value;if(peek()==='('){take();value=add();if(take()!==')')throw new Error('Missing closing parenthesis')}else{const token=take();if(!token||! /^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(token))throw new Error('Expected a number');value=Number(token)}while(peek()==='%'){take();value/=100}return value}
    function unary(){if(peek()==='+'){take();return unary()}if(peek()==='-'){take();return-unary()}return primary()}
    function multiply(){let value=unary();while(peek()==='*'||peek()==='/'){const op=take(),right=unary();if(op==='/'&&right===0)throw new Error('Cannot divide by zero');value=op==='*'?value*right:value/right}return value}
    function add(){let value=multiply();while(peek()==='+'||peek()==='-'){const op=take(),right=multiply();value=op==='+'?value+right:value-right}return value}
    const value=add();if(at!==tokens.length||!Number.isFinite(value))throw new Error('Invalid expression');return Number(value.toPrecision(12));
  }
  const pretty=value=>Number(value).toLocaleString('en-US',{maximumFractionDigits:10,useGrouping:true});
  function saveState(){D.write(stateKey,{expression,justCalculated:!!saved?.justCalculated})}
  function render(){expressionField.value=expression;try{resultField.textContent=pretty(evaluateExpression(expression))}catch{resultField.textContent=expression?'…':'0'}history=Array.isArray(history)?history:[];$('calculatorHistory').innerHTML=history.slice(0,25).map((item,index)=>`<button class="history-item" data-replay="${index}" aria-label="Reuse calculation ${D.esc(item.expression)} equals ${D.esc(item.result)}"><span>${D.esc(item.expression)}</span><b>${D.esc(item.result)}</b></button>`).join('')||'<p class="empty">Your completed calculations will appear here.</p>';}
  function append(value){if(/[0-9.]/.test(value)&&saved?.justCalculated){expression='';saved={}}else if(/[+−×÷]/.test(value)&&saved?.justCalculated)saved={};expression+=value;saveState();render()}
  function clear(){expression='';saved={};saveState();render()}
  function backspace(){expression=expression.slice(0,-1);saved={};saveState();render()}
  function toggleSign(){const match=expression.match(/\d*\.?\d+$/);if(!match){expression+='-';saved={}}else{const start=match.index,hasMinus=expression[start-1]==='-'&&(start===1||/[+−×÷(]/.test(expression[start-2]||''));expression=hasMinus?expression.slice(0,start-1)+match[0]:expression.slice(0,start)+'-'+match[0];saved={}}saveState();render()}
  function calculate(){try{const original=expression.trim();if(!original) return;const value=evaluateExpression(original),result=pretty(value);history.unshift({expression:original,result,at:new Date().toISOString()});history=history.slice(0,50);D.write(historyKey,history);expression=String(value);saved={justCalculated:true};saveState();render();D.toast('Calculation saved')}catch(err){resultField.textContent='Error';D.toast(err.message||'Check the expression')}}
  function key(value){if(value==='AC')clear();else if(value==='DEL')backspace();else if(value==='=')calculate();else if(value==='±')toggleSign();else append(value)}
  document.querySelectorAll('[data-calc-key]').forEach(button=>button.onclick=()=>key(button.dataset.calcKey));
  document.addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey||(/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||'')&&document.activeElement!==expressionField))return;if(/^[0-9.]$/.test(e.key)){e.preventDefault();append(e.key)}else if(['+','-','*','/','(',')','%'].includes(e.key)){e.preventDefault();append(({ '*':'×','/':'÷','-':'−'})[e.key]||e.key)}else if(e.key==='Enter'||e.key==='='){e.preventDefault();calculate()}else if(e.key==='Backspace'){e.preventDefault();backspace()}else if(e.key==='Escape'){e.preventDefault();clear()}});
  $('calculatorHistory').onclick=e=>{const b=e.target.closest('[data-replay]');if(!b)return;const item=history[+b.dataset.replay];if(!item)return;expression=item.expression;saved={};saveState();render()};
  $('clearHistory').onclick=async()=>{if(!history.length)return;if(!await D.confirmAction('Clear the saved calculation history?','Clear history'))return;history=[];D.write(historyKey,history);render();D.toast('Calculation history cleared')};
  render();
})();

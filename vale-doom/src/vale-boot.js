const box=()=>document.getElementById('loading');
const bootError=message=>{
 const el=box();if(!el||el.dataset.failed)return;el.dataset.failed='1';
 el.querySelector('p').textContent=message;
 const retry=document.createElement('button');retry.textContent='Tentar novamente';
 retry.onclick=()=>location.reload();el.append(retry);
};
const warning=setTimeout(()=>{
 const el=box();if(el&&!el.dataset.failed){const p=document.createElement('p');p.textContent='Ainda carregando. Aguarde; não recarregue enquanto estiver avançando.';el.append(p);}
},45000);
import('./main.js?v=locomocao63-raildo4').catch(()=>bootError('Não consegui baixar os arquivos do jogo. Tente recarregar a página.'));

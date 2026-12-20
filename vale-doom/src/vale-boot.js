    const bootError=(message)=>{
      const box=document.getElementById('loading');
      if(!box || box.dataset.failed)return;
      box.dataset.failed='1';
      box.querySelector('p').textContent=message;
      const retry=document.createElement('button');
      retry.textContent='Tentar novamente';
      retry.onclick=()=>location.reload();
      box.append(retry);
    };
    setTimeout(()=>bootError('A prévia demorou para iniciar. Tente recarregar a página.'),30000);
    import('./main.js?v=elemental-realms-v1').catch(()=>bootError('Não consegui baixar os arquivos do jogo. Tente recarregar a página.'));

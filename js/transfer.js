(function(){
 const info=$('transferReserveInfo'),txt=$('transferReserveText'),field=$('transferReserveDebtField');
 info.onclick=()=>{txt.hidden=!txt.hidden;info.setAttribute('aria-expanded',String(!txt.hidden))};
 /* updateTransferHint writes the explanation into the first .hint inside the field: keep it, but collapsed behind "?" */
 const origHint=window.updateTransferHint;
 window.updateTransferHint=function(){origHint.apply(this,arguments);txt.textContent='При переводе в Буфер долг резервам увеличится по счёту-источнику. При отмене перевода изменение долга будет отменено.'};
 const open=window.openTransferModal;
 window.openTransferModal=function(){open.apply(this,arguments);txt.hidden=true;info.setAttribute('aria-expanded','false')};
})();

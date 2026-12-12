if (!localStorage.getItem('lang')) localStorage.setItem('lang', JSON.stringify('zh-CN'));
const back = document.createElement('a');
back.textContent = '← 模枢工作台';
back.setAttribute('aria-label', '返回模枢工作台或当前项目');
Object.assign(back.style, {
  position: 'fixed',
  zIndex: '40',
  top: '9px',
  right: '85px',
  padding: '7px 10px',
  background: '#eef1e7',
  border: '1px solid #cad5c2',
  borderRadius: '8px',
  color: '#36543d',
  font: '12px/1.4 system-ui',
  textDecoration: 'none',
});
const update = () => {
  const match = location.pathname.match(/^\/c\/([^/]+)/);
  back.href = '/moshu/return' + (match ? '?conversation=' + encodeURIComponent(match[1]) : '');
};
back.addEventListener('focus', update);
back.addEventListener('pointerdown', update);
update();
document.body.append(back);

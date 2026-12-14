import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

// 不启用 StrictMode：搜索是计费调用，挂载 effect 只应跑一次（与旧 Vue 版行为一致）。
createRoot(document.getElementById('root')!).render(<App />);

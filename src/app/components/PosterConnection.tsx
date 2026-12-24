import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, ArrowUpRight, ImagePlus } from 'lucide-react';
import {
  configurePoster, isHostedPosterPage, readPosterConfig, unlockHostedPoster,
  PosterOfflineError, posterKeyPage, posterRecharge, type PosterConfig
} from '@/lib/livePoster';
import { posterChoice } from '@/lib/posterChoice';
import { POSTER_CHAT_LABEL, type PosterModelId } from '../../../shared/posterModels.js';
import '@/styles/poster-connection.css';

export function PosterConnection({config,model,billing,offline,home,onClose,onChange,onDone,onOffline}:{
  model:PosterModelId;
  config:PosterConfig|null; billing:boolean; offline:boolean; home:boolean; onClose:()=>void; onOffline:()=>void;
  onChange:(value:PosterConfig)=>void; onDone:()=>void;
}) {
  const choice = posterChoice(model);
  const hosted = config?.hosted || isHostedPosterPage();
  const needsAccess = hosted && !config?.publicAccess && config?.accessRequired && !config.localOnly;
  const dialog=useRef<HTMLDialogElement>(null);
  const credential=useRef<HTMLInputElement>(null);
  const [error,setError]=useState('');
  const [saving,setSaving]=useState(false);
  useEffect(()=>{
    const node = dialog.current!;
    node.showModal();
    return ()=>node.close();
  },[]);
  async function save(clear=false) {
    if (saving) return;
    setSaving(true); setError('');
    try {
      const value=credential.current?.value.trim() || '';
      if (config?.localOnly || offline || (hosted && !needsAccess) || (!clear && !value && config?.configured)) {
        const current = await readPosterConfig();
        if (current.localOnly) {
          onChange(current);
          setError(hosted ? '线上海报服务尚未开放，请联系部署方。' : '百炼连接仍受限。已保留当前任务。');
          return;
        }
        if (!current.chatModel) throw new Error(hosted ? '线上海报服务未就绪，请稍后再试。' : '请重新启动本机 CMS 服务。');
        onChange(current);
        if (current.configured) onDone();
        return;
      }
      const status = hosted ? await unlockHostedPoster(value) : await configurePoster(clear ? null : value);
      if (credential.current) credential.current.value='';
      onChange(status);
      if (!clear && status.configured) onDone();
    } catch (e) {
      if (e instanceof PosterOfflineError) {
        if (offline) setError(hosted ? e.message : '仍未连接到本机服务。请检查启动窗口是否有报错。');
        else onOffline();
      } else setError(e instanceof Error ? e.message : '配置失败，请重试。');
    }
    finally { setSaving(false); }
  }
  return createPortal(
    <dialog className="poster-connect" ref={dialog} onCancel={onClose} aria-labelledby="poster-connect-title"
      onClick={e=>{ if (e.target===dialog.current) onClose(); }}>
      <form onSubmit={e=>{ e.preventDefault(); void save(); }} autoComplete="off">
        <header><ImagePlus size={20} /><h2 id="poster-connect-title">{
          config?.localOnly ? (hosted ? '线上海报暂未开放' : '百炼连接受限')
            : offline ? (hosted ? '线上海报服务暂时无法连接' : '本机海报服务已断开')
            : billing ? '账户余额不足'
            : hosted ? '连接线上海报工作台' : '连接千问对话与图像模型'
        }</h2>
          <button type="button" onClick={onClose} aria-label="关闭"><X size={18}/></button>
        </header>
        {config?.localOnly ? <>
          {hosted ? <p>线上百炼连接尚未配置。请联系部署方，或稍后检查连接。</p> : <>
            <p>工作台已连接本机服务，可以查看历史任务和本地图片。当前环境限制访问阿里云百炼，暂时无法对话或生成图片。</p>
            <p>无需重新填写密钥。联网权限恢复后再检查连接，不会自动重发消息。</p>
          </>}
          {error && <p role="alert">{error}</p>}
          <footer>
            <button type="button" onClick={onClose}>关闭</button>
            <button type="submit" disabled={saving}>{saving?'正在检查…':'检查连接'}</button>
          </footer>
        </> : offline ? <>
          {hosted ? <p>点击「重新连接」检查线上服务状态。当前任务会保留。</p> : <>
            <p>请确认本机 CMS 服务正在运行，再点击「重新连接」。</p>
            <p>重新连接只检查服务状态，不会重新发送消息或生成图片。服务重启后需要重新填写密钥。</p>
          </>}
          {error && <p role="alert">{error}</p>}
          <footer>
            <button type="button" onClick={onClose}>关闭</button>
            <button type="submit" disabled={saving}>{saving?'正在检查…':'重新连接'}</button>
          </footer>
        </> : <>
        <div className="poster-model-card">
          <strong>{choice.tier} · 千问图像 {choice.name}</strong>
          <span>{choice.price}</span>
          <p>{POSTER_CHAT_LABEL} 负责对话和判断需求，按用量另计费。</p>
          <p className="poster-price-details">{choice.info}{choice.maxImages === 3 ? '，每张输入图另计 ¥0.02' : ''}</p>
        </div>
        {billing ? <>
          {config?.publicAccess ? <p>当前线上模型额度暂不可用，请稍后重试。</p> : <>
            <p>请在阿里云核对余额并按需充值。到账后，可重新发送消息或单独重试失败的图片。</p>
            <a href={posterRecharge} target="_blank" rel="noreferrer noopener">打开阿里云充值页 <ArrowUpRight size={15}/></a>
          </>}
          <footer><button type="button" onClick={onClose}>返回画布</button></footer>
        </> : hosted ? <>
          {needsAccess ? <>
            <label htmlFor="poster-access-code">海报访问码</label>
            <input ref={credential} id="poster-access-code" type="password" autoComplete="off" spellCheck={false}
              required maxLength={256} disabled={saving} placeholder="输入部署方提供的访问码" />
            <p>访问码通过验证后即可在此浏览器使用线上出图。千问对话与图片生成按用量计费，请使用脱敏内容。</p>
          </> : <p>{config?.configured ? '线上千问模型已连接。' : '检查线上海报服务的连接状态。'}</p>}
          {error && <p role="alert">{error}</p>}
          <footer>
            <button type="button" onClick={onClose}>取消</button>
            <button type="submit" disabled={saving}>{
              saving ? '正在检查…' : needsAccess ? '验证访问码' : config?.configured && home ? '进入海报工作台' : '检查连接'
            }</button>
          </footer>
        </> : <>
          <label htmlFor="poster-local-key">API Key
            <a href={posterKeyPage} target="_blank" rel="noreferrer noopener">前往百炼获取 <ArrowUpRight size={15}/></a>
          </label>
          <input ref={credential} id="poster-local-key" type="password" autoComplete="new-password" spellCheck={false}
            required={!config?.configured} disabled={saving} placeholder={config?.configured?'已配置，留空沿用当前密钥':'粘贴北京地域的 sk- 密钥'} />
          <p>密钥只在本机服务内存中使用。发送消息会将本轮需求、近期对话和当前选中或上传的图片发送给百炼。请使用脱敏内容。</p>
          <p>对话和生图共用北京地域的 API Key。需要出图时会再调用图像模型，按张计费。图片保存在本机。</p>
          {error && <p role="alert">{error}</p>}
          <footer>
            {config?.configured && <button type="button" disabled={saving} onClick={()=>void save(true)}>清除临时密钥</button>}
            <button type="button" onClick={onClose}>取消</button>
            <button type="submit" disabled={saving}>{home?'进入海报工作台':'确认配置'}</button>
          </footer>
        </>}
        </>}
      </form>
    </dialog>,document.body
  );
}

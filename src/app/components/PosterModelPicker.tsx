import * as Menu from '@radix-ui/react-dropdown-menu';
import { Check, ChevronDown, KeyRound } from 'lucide-react';
import { POSTER_CHAT_LABEL, POSTER_MODELS, type PosterModelId } from '../../../shared/posterModels.js';
import { posterChoice } from '@/lib/posterChoice';

type Props = {
  value: PosterModelId;
  connected: boolean;
  localOnly?: boolean;
  hosted?: boolean;
  publicAccess?: boolean;
  onChange: (model: PosterModelId) => void;
  onConnect: () => void;
};

export function PosterModelPicker({ value, connected, localOnly, hosted, publicAccess, onChange, onConnect }: Props) {
  const current = posterChoice(value);
  const connectionLabel = publicAccess ? '检查模型连接'
    : hosted ? '海报访问权限'
    : localOnly ? '百炼连接受限'
    : connected ? '管理 API Key' : '连接模型';
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger className="poster-model" type="button" data-connected={connected}
        aria-label={'选择海报模型，当前' + current.tier + '，千问图像 ' + current.name}
        title={'千问图像 ' + current.name + ' · ' + current.price + ' · ' + current.info}>
        {current.tier}<ChevronDown size={13} aria-hidden="true" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className="poster-model-menu" align="end" side="top"
          sideOffset={9} collisionPadding={12} aria-label="海报模型">
          <Menu.Label className="poster-model-menu-title">
            <span>千问图像</span><span>生成价格</span>
          </Menu.Label>
          <Menu.RadioGroup value={value} onValueChange={id => onChange(posterChoice(id).id)}>
            {POSTER_MODELS.map(option => (
              <Menu.RadioItem key={option.id} value={option.id} className="poster-model-option">
                <span className="poster-model-check"><Menu.ItemIndicator><Check size={15} strokeWidth={2.5} /></Menu.ItemIndicator></span>
                <span><strong>{option.tier}</strong><small>{option.name}</small></span>
                <span className="poster-option-price">{option.price}<small>{option.info}</small></span>
              </Menu.RadioItem>
            ))}
          </Menu.RadioGroup>
          <Menu.Label className="poster-model-note">均衡、极致每张输入图另计 ¥0.02，含编辑原图。{POSTER_CHAT_LABEL} 负责对话和判断需求，按用量另计费。</Menu.Label>
          {(!publicAccess || !connected) && <>
            <Menu.Separator className="poster-model-separator" />
            <Menu.Item className="poster-model-settings" onSelect={onConnect}>
              {!publicAccess && <KeyRound size={14} />}{connectionLabel}
            </Menu.Item>
          </>}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}


'use client';

/**
 * 組合策略 in 新增交易: one row per leg (履約價、成交價、目前價) with the net premium below it, and what the whole
 * position pays at expiry beside the form. The maths and the trades it becomes are in lib/option-combo.
 */
import {
  comboLegs, comboNet, comboStrategies, comboStrategy, comboStrikesReversed, editComboLeg,
  type ComboDraft, type ComboId, type ComboOutcome, type ComboSide,
} from '@/lib/option-combo';
import type { OptionRight } from '@/lib/options';

const legName = (leg: { direction: ComboSide; right: OptionRight }) => `${leg.direction < 0 ? '賣' : '買'} ${leg.right === 'put' ? 'PUT' : 'CALL'}`;
/** 「賣 PUT、賣 CALL」. */
export const comboLegNames = (draft: ComboDraft, side: ComboSide) => comboLegs(draft, side).map(legName).join('、');
/** Which leg the strike shortcuts fill in next. */
export const comboTarget = (draft: ComboDraft, side: ComboSide) => comboStrategy(draft.id).sameStrike ? '兩腿同一個履約價' : `填入 ${legName(comboLegs(draft, side)[draft.active])}`;

export function ComboChips({ value, onPick }: { value: ComboId | null; onPick: (id: ComboId) => void }) {
  return <div className="strategy-shortcuts" role="group" aria-label="多腿組合策略"><span>組合策略</span>{comboStrategies.map((strategy) => <button
    type="button" key={strategy.id} className={value === strategy.id ? 'active' : ''} aria-pressed={value === strategy.id} title={strategy.hint} onClick={() => onPick(strategy.id)}
  >{strategy.label}</button>)}</div>;
}

export function ComboLegs({ draft, side, closed, quantity, money, onChange }: {
  draft: ComboDraft; side: ComboSide; closed: boolean; quantity: number; money: (value: number) => string; onChange: (draft: ComboDraft) => void;
}) {
  const strategy = comboStrategy(draft.id);
  const legs = comboLegs(draft, side);
  const net = comboNet(legs);
  const now = closed ? '平倉價' : '目前價';
  return <div className="combo-legs">
    <div className="form-grid combo-row combo-head" aria-hidden="true"><span>組成</span><span>履約價</span><span>成交價</span><span>{now}</span></div>
    {legs.map((leg, index) => {
      const typed = draft.legs[index];
      const field = (key: 'strike' | 'entry' | 'current', label: string, required: boolean, placeholder?: string) => <input
        type="number" inputMode="decimal" min="0" step="any" required={required} placeholder={placeholder} aria-label={`${legName(leg)} ${label}`} value={typed[key]}
        onFocus={() => { if (key === 'strike' && draft.active !== index) onChange({ ...draft, active: index }); }}
        onChange={(event) => onChange({ ...editComboLeg(draft, index, { [key]: event.target.value }), active: index })}
      />;
      return <div key={index} className={`form-grid combo-row combo-leg ${leg.direction < 0 ? 'is-sell' : 'is-buy'} ${!strategy.sameStrike && draft.active === index ? 'is-active' : ''}`} role="group" aria-label={legName(leg)}>
        <b>{legName(leg)}</b>
        {field('strike', '履約價', true)}
        <span className="money-input"><span>$</span>{field('entry', '成交價', true)}</span>
        <span className="money-input"><span>$</span>{field('current', now, closed, closed ? undefined : '同左')}</span>
      </div>;
    })}
    <p className="combo-net" aria-live="polite">{net === null
      ? <span>填好每一腿的成交價，就會算出淨收或淨付的權利金。</span>
      : <><span>{net >= 0 ? '每組淨收' : '每組淨付'}</span><b>{money(Math.abs(net))}</b><i>× 100 × {quantity} 組 =</i><b className={net >= 0 ? 'positive' : 'negative'}>{money(Math.abs(net) * 100 * quantity)}</b></>}
    {comboStrikesReversed(draft) && <em>履約價的高低和一般{strategy.label}相反，請再確認。</em>}</p>
  </div>;
}

/** What the position pays at expiry. A null limit means none. */
export function ComboSummary({ outcome, days, delta, money }: { outcome: ComboOutcome | null; days: number | null; delta: string | null; money: (value: number) => string }) {
  const profit = outcome?.maxProfit;
  const loss = outcome?.maxLoss;
  return <div className="option-summary">
    <p className="eyebrow">Option analytics</p>
    <dl>
      <div><dt>損益兩平</dt><dd title="到期時不賺不賠的股價（已計入手續費）">{outcome?.breakevens.length ? outcome.breakevens.map((value) => money(value)).join('／') : '—'}</dd></div>
      <div><dt>最大獲利</dt><dd className={!outcome || profit === undefined ? '' : profit === null || profit >= 0 ? 'positive' : 'negative'}>{!outcome || profit === undefined ? '—' : profit === null ? '無上限' : money(profit)}</dd></div>
      <div><dt>最大虧損</dt><dd className={!outcome || loss === undefined || loss === 0 ? '' : 'negative'}>{!outcome || loss === undefined ? '—' : loss === null ? '無上限' : money(loss ? -loss : 0)}</dd></div>
      <div><dt>到期天數（DTE）</dt><dd>{days === null ? '未填到期日' : `${days} 天`}</dd></div>
      <div><dt>Delta</dt><dd>{delta ?? '—'}</dd></div>
    </dl>
    <p className="option-summary-note">以到期時計算；提早平倉或被指派，結果會不同。</p>
  </div>;
}

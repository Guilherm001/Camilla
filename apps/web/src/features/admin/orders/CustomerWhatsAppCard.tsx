import { useState } from 'react';
import type { OrderDetail } from '@loja/shared';
import { SelectField } from '../../../components/ui/SelectField';
import { WhatsAppIcon } from '../../../components/ui/icons';
import { formatPhone } from '../../../lib/format';
import {
  MESSAGE_LABELS,
  buildMessage,
  customerWhatsappUrl,
  suggestedMessage,
  type MessageKind,
} from './customer-messages';

const OPTIONS = (Object.keys(MESSAGE_LABELS) as MessageKind[]).map((value) => ({
  value,
  label: MESSAGE_LABELS[value],
}));

/** "Avisar a cliente": mensagem pronta (editável) que abre direto no WhatsApp. */
export function CustomerWhatsAppCard({ order }: { order: OrderDetail }) {
  const [kind, setKind] = useState<MessageKind>(() => suggestedMessage(order));
  const [text, setText] = useState(() => buildMessage(kind, order, window.location.origin));
  const phone = order.customer.phone;

  function choose(next: MessageKind) {
    setKind(next);
    setText(buildMessage(next, order, window.location.origin));
  }

  return (
    <section className="rounded-2xl border border-brand-100 bg-white p-5">
      <h2 className="font-bold text-stone-900">Avisar a cliente pelo WhatsApp</h2>
      <p className="mt-1 text-sm text-stone-600">
        {phone ? (
          <>
            Para <strong>{formatPhone(phone)}</strong>. Revise o texto e toque no botão.
          </>
        ) : (
          'A cliente não informou telefone: o WhatsApp vai abrir para você escolher o contato.'
        )}
      </p>

      <div className="mt-4 flex flex-col gap-3">
        <SelectField
          label="Mensagem"
          placeholder={null}
          options={OPTIONS}
          value={kind}
          onChange={(event) => choose(event.target.value as MessageKind)}
        />
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-stone-700">Texto (dá para editar)</span>
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={7}
            maxLength={1500}
            className="rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
          />
        </label>
        <a
          href={customerWhatsappUrl(phone, text)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 rounded-full bg-emerald-600 px-5 py-3 font-semibold text-white hover:bg-emerald-700"
        >
          <WhatsAppIcon className="size-5" /> Abrir no WhatsApp
        </a>
      </div>
    </section>
  );
}

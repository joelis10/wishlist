"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "./modal";

type ConnectedItem = {
  id: number;
  title: string;
  price: string | null;
  currency: string;
  image: string | null;
};

type Props = {
  open: boolean;
  count: number;
  login: string | null;
  items: ConnectedItem[];
};

function formatPrice(price: string | null, currency: string): string | null {
  if (price == null) return null;
  const value = Number(price);
  if (!Number.isFinite(value)) return null;
  try {
    return new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(value);
  } catch {
    return `${price} ${currency}`;
  }
}

export function VintedConnectedModal({ open, count, login, items }: Props) {
  const router = useRouter();
  const [visible, setVisible] = useState(open);

  if (!visible) return null;

  function close() {
    setVisible(false);
    router.replace("/settings#vinted", { scroll: false });
  }

  return (
    <Modal
      open={visible}
      onClose={close}
      title="Vinted connected"
      size="md"
      footer={
        <div className="flex justify-end">
          <button type="button" className="btn btn-primary" onClick={close}>
            Got it
          </button>
        </div>
      }
    >
      <div className="space-y-4 pb-2">
        <p className="text-sm leading-relaxed text-muted">
          Found{" "}
          <strong className="text-ink">
            {count} favourite{count === 1 ? "" : "s"}
          </strong>
          {login ? (
            <>
              {" "}
              in <span className="text-ink">@{login}</span>
            </>
          ) : null}
          .
        </p>

        {items.length > 0 ? (
          <ul className="space-y-2">
            {items.map((item) => {
              const price = formatPrice(item.price, item.currency);
              return (
                <li
                  key={item.id}
                  className="flex items-center gap-3 rounded-xl border border-line bg-surface/60 p-2"
                >
                  {item.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.image}
                      alt=""
                      className="size-12 shrink-0 rounded-lg border border-line object-cover"
                    />
                  ) : null}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-ink">{item.title}</span>
                    {price ? <span className="text-xs text-muted">{price}</span> : null}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : null}

        <p className="text-sm leading-relaxed text-muted">
          Open a wishlist, tap <strong className="text-ink">Add item</strong>, then choose{" "}
          <strong className="text-ink">Add from Vinted wishlist</strong> to pick what to import.
        </p>
      </div>
    </Modal>
  );
}

"use client";

import { useTransition } from "react";
import { disconnectAction } from "./actions";

export function DisconnectButton({ network }: { network: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      className="btn-danger"
      disabled={pending}
      onClick={() => {
        if (confirm("¿Desconectar esta cuenta? Los posts programados no se van a poder publicar.")) {
          startTransition(() => disconnectAction(network));
        }
      }}
    >
      Desconectar
    </button>
  );
}

"use client";

import React from "react";
import { THEME, TonConnectUIProvider } from "@tonconnect/ui-react";

export function TonConnectProvider({ children }: { children: React.ReactNode }) {
  return (
    <TonConnectUIProvider
      manifestUrl="/tonconnect-manifest.json"
      uiPreferences={{
        theme: THEME.DARK,
        borderRadius: "m",
      }}
    >
      {children}
    </TonConnectUIProvider>
  );
}

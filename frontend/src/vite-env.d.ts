/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SLOT_MACHINE_ADDRESS?: string;
  readonly VITE_RANDOM_ORACLE_ADDRESS?: string;
  readonly VITE_CHAIN_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

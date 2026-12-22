// SWC: wrap forwardRef-injected types so decorator metadata does not touch circular imports early.
export type WrapperType<T> = T;

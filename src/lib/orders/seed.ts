import { parseBrasiliaDateToIso, type ParsedSyncPayOrder } from "./syncpay-parser";

/**
 * Carga inicial dos 8 pedidos pagos da Lacrê (datas convertidas do fuso America/Sao_Paulo -03:00).
 */
export const INITIAL_SEED_PAID_ORDERS: ParsedSyncPayOrder[] = [
  {
    external_order_id: "CRCSEED001",
    cliente_nome: "ALESSANDRA MACHADO BRUM",
    cliente_email: "alessandrambrum@yahoo.com.br",
    cliente_telefone: "31991370233",
    amount: 71.78,
    status_pagamento: "Pago",
    data_pagamento: parseBrasiliaDateToIso("19/12/2026 09:00")!,
  },
  {
    external_order_id: "CRCSEED002",
    cliente_nome: "JANE PEREIRA BARBOSA",
    cliente_email: "janepereirab46@gmail.com",
    cliente_telefone: "55119512658",
    amount: 35.89,
    status_pagamento: "Pago",
    data_pagamento: parseBrasiliaDateToIso("19/12/2026 06:21")!,
  },
  {
    external_order_id: "CRCSEED003",
    cliente_nome: "ANA CAROLINA DE PAIVA MARTINS",
    cliente_email: "anapaiva450@gmail.com",
    cliente_telefone: "34999300522",
    amount: 35.89,
    status_pagamento: "Pago",
    data_pagamento: parseBrasiliaDateToIso("18/12/2026 17:41")!,
  },
  {
    external_order_id: "CRCSEED004",
    cliente_nome: "ROSELENE PEREIRA LEITE",
    cliente_email: "roselenep@hotmail.com",
    cliente_telefone: "21991038614",
    amount: 35.89,
    status_pagamento: "Pago",
    data_pagamento: parseBrasiliaDateToIso("17/12/2026 23:25")!,
  },
  {
    external_order_id: "CRCSEED005",
    cliente_nome: "MARIA ANTONIA MOURA DOS SANTOS",
    cliente_email: "maria-antonia.m@hotmail.com",
    cliente_telefone: "27996530585",
    amount: 35.89,
    status_pagamento: "Pago",
    data_pagamento: parseBrasiliaDateToIso("17/12/2026 21:58")!,
  },
  {
    external_order_id: "CRCSEED006",
    cliente_nome: "LILIANE BAZZO NOGUEIRA SOARES",
    cliente_email: "lilikarip@hotmail.com",
    cliente_telefone: "18981346474",
    amount: 152.53,
    status_pagamento: "Pago",
    data_pagamento: parseBrasiliaDateToIso("17/12/2026 19:24")!,
  },
  {
    external_order_id: "CRCSEED007",
    cliente_nome: "Yasmim Rocha Carozo",
    cliente_email: "yasmimrochacarozo@gmail.com",
    cliente_telefone: "82993125795",
    amount: 99.14,
    status_pagamento: "Pago",
    data_pagamento: parseBrasiliaDateToIso("17/12/2026 19:17")!,
  },
  {
    external_order_id: "CRCSEED008",
    cliente_nome: "ROSANA CAVALHEIRO",
    cliente_email: "rosanaca19@gmail.com",
    cliente_telefone: "11996868753",
    amount: 64.6,
    status_pagamento: "Pago",
    data_pagamento: parseBrasiliaDateToIso("17/12/2026 18:08")!,
  },
];

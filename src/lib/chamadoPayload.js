import { mensagemDeLimite, textoDoErro } from './limitesPlano.js';

// O que a tela pode gravar em `chamado`. O restante (id, created_at,
// created_date vindo do alias de leitura, objeto de UI) não entra no insert:
// coluna desconhecida quebra o PostgREST com "schema cache", e id nulo
// atropela o default do Postgres.
const COLUNAS = [
  'empresa_id',
  'cliente_id',
  'tecnico_id',
  'equipamento_id',
  'equipamentos_ids',
  'numero_chamado',
  'titulo',
  'descricao',
  'local',
  'tipo_problema',
  'prioridade',
  'status',
  'data_abertura',
  'data_agendamento',
  'data_finalizacao',
  'data_lembrete_proxima_manutencao',
  'hora_lembrete_proxima_manutencao',
  'lembrete_manutencao_enviado',
  'fotos_anexos',
  'fotos_finalizacao',
  'videos_finalizacao',
  'nome_cliente_confirmacao',
  'assinatura_cliente',
  'observacoes_tecnico',
  'observacoes_empresa',
  'motivo_reabertura',
  'valor_servico',
  'origem',
  'solicitante_nome',
  'solicitante_contato',
];

const ARRAYS = new Set([
  'equipamentos_ids',
  'fotos_anexos',
  'fotos_finalizacao',
  'videos_finalizacao',
]);

const UUIDS = new Set(['empresa_id', 'cliente_id', 'tecnico_id', 'equipamento_id']);

const INSTANTES = new Set(['data_abertura', 'data_agendamento', 'data_finalizacao']);

const TIPOS = new Set(['manutencao_preventiva', 'manutencao_corretiva', 'instalacao', 'emergencia', 'outro']);
const PRIORIDADES = new Set(['baixa', 'media', 'alta', 'urgente']);
const STATUS = new Set([
  'pendente',
  'em_andamento',
  'aguardando_pecas',
  'aguardando_aprovacao_empresa',
  'finalizado',
  'cancelado',
]);
const ORIGENS = new Set(['manual', 'qr_code']);

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const COLUNA_LEIGAVEL = {
  cliente_id: 'o cliente',
  tecnico_id: 'o técnico',
  empresa_id: 'a empresa',
  equipamento_id: 'o equipamento',
  titulo: 'o título',
  descricao: 'a descrição',
  data_agendamento: 'a data de agendamento',
  data_abertura: 'a data de abertura',
  fotos_anexos: 'as fotos',
  fotos_finalizacao: 'as fotos de finalização',
  videos_finalizacao: 'os vídeos',
  equipamentos_ids: 'os equipamentos',
  prioridade: 'a prioridade',
  status: 'o status',
};

export function textoVazio(valor) {
  return valor == null || (typeof valor === 'string' && valor.trim() === '');
}

export function uuidOuNull(valor) {
  if (textoVazio(valor)) return null;
  const texto = String(valor).trim();
  return UUID_RE.test(texto) ? texto : null;
}

// datetime-local não tem fuso. O Postgres da Supabase lê "2026-12-02T10:25"
// como UTC e a visita das 10:25 em São Paulo vira 07:25. "02/12/2026 10:25"
// (o que o calendário mostra, ou um navegador sem datetime-local) o banco
// recusa inteiro. Os dois viram o instante local da máquina de quem agendou.
export function instanteLocalParaIso(valor) {
  if (textoVazio(valor)) return { iso: null, invalido: false };
  if (valor instanceof Date) {
    return Number.isNaN(valor.getTime())
      ? { iso: null, invalido: true }
      : { iso: valor.toISOString(), invalido: false };
  }

  const texto = String(valor).trim();

  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/.test(texto)) {
    const data = new Date(texto);
    return Number.isNaN(data.getTime())
      ? { iso: null, invalido: true }
      : { iso: data.toISOString(), invalido: false };
  }

  const local = texto.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (local) {
    const data = new Date(
      Number(local[1]),
      Number(local[2]) - 1,
      Number(local[3]),
      Number(local[4]),
      Number(local[5]),
      Number(local[6] || 0),
    );
    return Number.isNaN(data.getTime())
      ? { iso: null, invalido: true }
      : { iso: data.toISOString(), invalido: false };
  }

  const br = texto.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/);
  if (br) {
    const data = new Date(
      Number(br[3]),
      Number(br[2]) - 1,
      Number(br[1]),
      Number(br[4] || 0),
      Number(br[5] || 0),
      Number(br[6] || 0),
    );
    return Number.isNaN(data.getTime())
      ? { iso: null, invalido: true }
      : { iso: data.toISOString(), invalido: false };
  }

  const fallback = new Date(texto);
  return Number.isNaN(fallback.getTime())
    ? { iso: null, invalido: true }
    : { iso: fallback.toISOString(), invalido: false };
}

// Valor do <input type="datetime-local">. O banco devolve timestamptz;
// o input só aceita "yyyy-MM-ddTHH:mm" sem fuso, no horário local.
export function valorParaDatetimeLocal(valor) {
  const { iso, invalido } = instanteLocalParaIso(valor);
  if (!iso || invalido) return '';
  const data = new Date(iso);
  const dois = (n) => String(n).padStart(2, '0');
  return `${data.getFullYear()}-${dois(data.getMonth() + 1)}-${dois(data.getDate())}T${dois(data.getHours())}:${dois(data.getMinutes())}`;
}

function enumOuNull(valor, permitidos) {
  if (textoVazio(valor)) return { valor: null, invalido: false };
  const texto = String(valor).trim();
  if (!permitidos.has(texto)) return { valor: null, invalido: true, texto };
  return { valor: texto, invalido: false };
}

// Devolve { payload, erro }. `erro` impede o insert. Campo opcional vazio
// sai do payload (null explícito em coluna NOT NULL com default também falha).
export function prepararChamado(dados = {}, { exigirCliente = true, exigirEmpresa = false } = {}) {
  const payload = {};
  const erros = [];

  for (const coluna of COLUNAS) {
    if (!Object.prototype.hasOwnProperty.call(dados, coluna)) continue;
    const bruto = dados[coluna];

    if (ARRAYS.has(coluna)) {
      if (textoVazio(bruto)) {
        payload[coluna] = [];
        continue;
      }
      if (!Array.isArray(bruto)) {
        erros.push(`O campo ${COLUNA_LEIGAVEL[coluna] || coluna} veio num formato que não é lista.`);
        continue;
      }
      payload[coluna] = bruto.filter((item) => !textoVazio(item));
      continue;
    }

    if (UUIDS.has(coluna)) {
      if (textoVazio(bruto)) continue;
      const id = uuidOuNull(bruto);
      if (!id) {
        erros.push(`O identificador de ${COLUNA_LEIGAVEL[coluna] || coluna} não é válido.`);
        continue;
      }
      payload[coluna] = id;
      continue;
    }

    if (INSTANTES.has(coluna)) {
      const { iso, invalido } = instanteLocalParaIso(bruto);
      if (invalido) {
        erros.push(`${COLUNA_LEIGAVEL[coluna] || 'A data'} não pôde ser lida. Escolha de novo no calendário.`);
        continue;
      }
      if (iso) payload[coluna] = iso;
      continue;
    }

    if (coluna === 'data_lembrete_proxima_manutencao') {
      if (textoVazio(bruto)) continue;
      const texto = String(bruto).trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) {
        erros.push('A data do lembrete precisa estar no formato AAAA-MM-DD.');
        continue;
      }
      payload[coluna] = texto;
      continue;
    }

    if (coluna === 'tipo_problema' || coluna === 'prioridade' || coluna === 'status' || coluna === 'origem') {
      const permitidos = coluna === 'tipo_problema'
        ? TIPOS
        : coluna === 'prioridade'
          ? PRIORIDADES
          : coluna === 'status'
            ? STATUS
            : ORIGENS;
      const resultado = enumOuNull(bruto, permitidos);
      if (resultado.invalido) {
        erros.push(`${COLUNA_LEIGAVEL[coluna] || coluna} "${resultado.texto}" não é um valor aceito.`);
        continue;
      }
      if (resultado.valor) payload[coluna] = resultado.valor;
      continue;
    }

    if (coluna === 'lembrete_manutencao_enviado') {
      payload[coluna] = bruto === true;
      continue;
    }

    if (typeof bruto === 'string') {
      if (bruto.trim() === '') continue;
      payload[coluna] = bruto;
      continue;
    }

    if (bruto == null) continue;
    payload[coluna] = bruto;
  }

  if (Array.isArray(payload.equipamentos_ids)) {
    payload.equipamento_id = payload.equipamentos_ids[0] || null;
    if (!payload.equipamento_id) delete payload.equipamento_id;
  }

  if (exigirEmpresa && !payload.empresa_id) {
    erros.unshift('Sua conta não está vinculada a uma empresa. Sem isso o chamado não grava.');
  }
  if (exigirCliente && !payload.cliente_id) {
    erros.unshift('Selecione o cliente. Sem ele o chamado não é gravado.');
  }
  if (textoVazio(payload.titulo)) erros.push('Informe o título do chamado.');
  if (textoVazio(payload.descricao)) erros.push('Descreva o problema.');

  return { payload, erro: erros[0] || null };
}

export function montarEventoDeChamado({
  chamadoId,
  empresaId,
  clienteId,
  tecnicoId,
  titulo,
  descricao,
  local,
  enderecoCliente,
  dataAgendamento,
}) {
  if (!uuidOuNull(clienteId)) {
    return { payload: null, erro: 'A agenda exige um cliente, e este chamado está sem cliente.' };
  }
  const { iso, invalido } = instanteLocalParaIso(dataAgendamento);
  if (!iso || invalido) {
    return { payload: null, erro: 'A data de agendamento não pôde ir para a agenda.' };
  }
  const fim = new Date(new Date(iso).getTime() + 2 * 60 * 60 * 1000);
  if (Number.isNaN(fim.getTime())) {
    return { payload: null, erro: 'A data de agendamento não pôde ir para a agenda.' };
  }
  const tituloLimpo = String(titulo || '').trim();
  if (!tituloLimpo) {
    return { payload: null, erro: 'O evento da agenda ficou sem título.' };
  }

  return {
    payload: {
      empresa_id: uuidOuNull(empresaId),
      chamado_id: uuidOuNull(chamadoId),
      cliente_id: uuidOuNull(clienteId),
      tecnico_id: uuidOuNull(tecnicoId),
      titulo: `🔧 ${tituloLimpo}`,
      descricao: textoVazio(descricao) ? null : String(descricao),
      tipo: 'chamado',
      origem: 'automatico',
      data_inicio: iso,
      data_fim: fim.toISOString(),
      endereco: textoVazio(local) ? (textoVazio(enderecoCliente) ? null : String(enderecoCliente)) : String(local),
      status: 'confirmado',
      cor: '#ef4444',
      notificacao_enviada: false,
    },
    erro: null,
  };
}

// O toast antigo engolia message/details/hint/code. Aqui o texto que a pessoa
// lê inclui o motivo, e o cru do Postgres vai entre parênteses quando a
// tradução não o repetiu.
export function mensagemDeFalhaChamado(erro, fallback = 'Erro ao criar chamado. Tente novamente.') {
  const limite = mensagemDeLimite(erro);
  const cru = textoDoErro(erro);
  const code = erro?.code ? String(erro.code) : '';

  let explicado = null;
  if (limite) {
    explicado = limite;
  } else if (code === 'VALIDACAO' && erro?.message) {
    explicado = erro.message;
  } else if (code === '23502' || /null value in column/i.test(cru)) {
    const coluna = cru.match(/column "([^"]+)"/i)?.[1];
    const nome = COLUNA_LEIGAVEL[coluna];
    explicado = nome
      ? `Faltou ${nome}. O banco recusou o chamado sem esse dado.`
      : 'Faltou um campo obrigatório e o chamado não foi gravado.';
  } else if (code === '23503' || /foreign key|violates foreign key/i.test(cru)) {
    explicado = 'O cliente, o técnico ou o equipamento escolhido não existe mais. Atualize a página e selecione de novo.';
  } else if (code === '23514' || /check constraint/i.test(cru)) {
    explicado = 'Algum valor não passou na regra do banco (tipo, prioridade ou status).';
  } else if (code === '42501' || /row-level security/i.test(cru)) {
    explicado = 'Sua conta não pode abrir este chamado. Técnico só abre chamado atribuído a ele, e só com acesso completo. Administrador da empresa abre qualquer um da própria empresa.';
  } else if (code === '22P02' || /invalid input syntax/i.test(cru)) {
    if (/uuid/i.test(cru)) {
      explicado = 'Um identificador de cliente, técnico ou equipamento foi enviado vazio ou inválido.';
    } else if (/timestamp|date/i.test(cru)) {
      explicado = 'A data de agendamento não pôde ser lida. Escolha de novo no calendário.';
    } else {
      explicado = 'Algum campo foi enviado num formato que o banco não aceita.';
    }
  } else if (code === 'PGRST116') {
    explicado = 'O registro pode ter sido gravado, mas a leitura de volta foi bloqueada. Atualize a página antes de tentar de novo, para não duplicar.';
  } else if (code === 'PGRST204' || /schema cache/i.test(cru)) {
    explicado = 'A tela tentou gravar uma coluna que este banco ainda não tem. Rode as migrations pendentes no Supabase.';
  } else if (cru) {
    explicado = cru;
  }

  if (!explicado) return fallback;
  if (cru && cru !== explicado && !explicado.includes(cru)) {
    return `${explicado} (${cru})`;
  }
  return explicado;
}

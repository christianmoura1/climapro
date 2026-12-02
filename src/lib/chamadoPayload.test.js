import assert from 'node:assert/strict';
import test from 'node:test';
import {
  instanteLocalParaIso,
  mensagemDeFalhaChamado,
  montarEventoDeChamado,
  prepararChamado,
} from './chamadoPayload.js';

const EMPRESA = '11111111-1111-4111-8111-111111111111';
const CLIENTE = '22222222-2222-4222-8222-222222222222';
const TECNICO = '33333333-3333-4333-8333-333333333333';

function base(extra = {}) {
  return {
    titulo: 'Ar não gela',
    descricao: 'Sala 2',
    cliente_id: CLIENTE,
    tecnico_id: TECNICO,
    empresa_id: EMPRESA,
    tipo_problema: 'manutencao_corretiva',
    prioridade: 'media',
    status: 'pendente',
    local: '',
    fotos_anexos: [],
    nome_cliente_confirmacao: '',
    ...extra,
  };
}

test('cliente vazio não vira null no insert: a tela barra antes', () => {
  const { payload, erro } = prepararChamado(base({ cliente_id: '' }), { exigirCliente: true, exigirEmpresa: true });
  assert.equal(payload.cliente_id, undefined);
  assert.match(erro, /cliente/i);
});

test('string vazia de campo opcional sai do payload', () => {
  const { payload, erro } = prepararChamado(base(), { exigirCliente: true, exigirEmpresa: true });
  assert.equal(erro, null);
  assert.equal(payload.local, undefined);
  assert.equal(payload.nome_cliente_confirmacao, undefined);
  assert.equal(payload.tecnico_id, TECNICO);
  assert.equal(payload.tipo_problema, 'manutencao_corretiva');
  assert.equal(payload.prioridade, 'media');
  assert.deepEqual(payload.fotos_anexos, []);
  assert.equal(payload.created_date, undefined);
  assert.equal(payload.id, undefined);
});

test('datetime-local das 10:25 vira instante local, não texto cru', () => {
  const { iso, invalido } = instanteLocalParaIso('2026-12-02T10:25');
  assert.equal(invalido, false);
  const data = new Date(iso);
  assert.equal(data.getFullYear(), 2026);
  assert.equal(data.getMonth(), 11);
  assert.equal(data.getDate(), 2);
  assert.equal(data.getHours(), 10);
  assert.equal(data.getMinutes(), 25);
  assert.notEqual(iso, '2026-12-02T10:25');
});

test('02/12/2026 10:25, o texto do calendário, também vira instante', () => {
  const cru = instanteLocalParaIso('02/12/2026 10:25');
  const local = instanteLocalParaIso('2026-12-02T10:25');
  assert.equal(cru.invalido, false);
  assert.equal(cru.iso, local.iso);
});

test('data ilegível não segue para o banco', () => {
  const { erro } = prepararChamado(base({ data_agendamento: 'amanhã de manhã' }), {
    exigirCliente: true,
    exigirEmpresa: true,
  });
  assert.match(erro, /data/i);
});

test('evento da agenda não nasce sem cliente e não derruba o horário', () => {
  const semCliente = montarEventoDeChamado({
    chamadoId: EMPRESA,
    empresaId: EMPRESA,
    clienteId: '',
    titulo: 'Visita',
    dataAgendamento: '2026-12-02T10:25',
  });
  assert.equal(semCliente.payload, null);
  assert.match(semCliente.erro, /cliente/i);

  const comCliente = montarEventoDeChamado({
    chamadoId: EMPRESA,
    empresaId: EMPRESA,
    clienteId: CLIENTE,
    tecnicoId: TECNICO,
    titulo: 'Visita',
    dataAgendamento: '2026-12-02T10:25',
  });
  assert.equal(comCliente.erro, null);
  assert.equal(comCliente.payload.origem, 'automatico');
  assert.equal(comCliente.payload.tipo, 'chamado');
  const inicio = new Date(comCliente.payload.data_inicio);
  assert.equal(inicio.getHours(), 10);
  assert.equal(inicio.getMinutes(), 25);
});

test('toast mostra a coluna que o Postgres recusou, não a frase genérica', () => {
  const texto = mensagemDeFalhaChamado({
    code: '23502',
    message: 'null value in column "cliente_id" of relation "chamado" violates not-null constraint',
  });
  assert.match(texto, /cliente/i);
  assert.match(texto, /null value in column/);
});

test('erro de permissão explica a policy em vez de pedir para tentar de novo', () => {
  const texto = mensagemDeFalhaChamado({
    code: '42501',
    message: 'new row violates row-level security policy for table "chamado"',
  });
  assert.match(texto, /não pode abrir/i);
  assert.match(texto, /row-level security/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { decidirVinculoTecnico } from './acessoTecnico.js';

const tecnico = { id: 'tec-1', empresa_id: 'emp-1' };

test('dono da mesma empresa continua administrador, mesmo já vinculado ao técnico', () => {
  const perfil = {
    tipo_usuario: 'admin_empresa',
    empresa_id: 'emp-1',
    tecnico_id: 'tec-1',
  };
  assert.equal(decidirVinculoTecnico(perfil, tecnico).acao, 'manter_admin');
});

test('dono sem vínculo de técnico também não é rebaixado', () => {
  const perfil = {
    tipo_usuario: 'admin_empresa',
    empresa_id: 'emp-1',
    tecnico_id: null,
  };
  assert.equal(decidirVinculoTecnico(perfil, tecnico).acao, 'manter_admin');
});

test('cadastro solto, sem empresa, vira técnico', () => {
  const perfil = {
    tipo_usuario: 'admin_empresa',
    empresa_id: null,
    tecnico_id: null,
  };
  assert.equal(decidirVinculoTecnico(perfil, tecnico).acao, 'tornar_tecnico');
});

test('administrador de outra empresa é recusado', () => {
  const perfil = {
    tipo_usuario: 'admin_empresa',
    empresa_id: 'emp-2',
    tecnico_id: null,
  };
  assert.equal(decidirVinculoTecnico(perfil, tecnico).acao, 'recusar');
});

test('técnico da mesma ficha segue técnico', () => {
  const perfil = {
    tipo_usuario: 'tecnico',
    empresa_id: 'emp-1',
    tecnico_id: 'tec-1',
  };
  assert.equal(decidirVinculoTecnico(perfil, tecnico).acao, 'tornar_tecnico');
});

test('sem perfil, cria a conta', () => {
  assert.equal(decidirVinculoTecnico(null, tecnico).acao, 'criar');
});

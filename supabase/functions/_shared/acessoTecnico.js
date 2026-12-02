// O que fazer com um perfil que já existe quando a empresa define a senha
// de um técnico. A conta do dono nasce como admin_empresa. Se o cadastro
// do técnico usa o mesmo e-mail, gravar a senha não pode rebaixar essa conta:
// a policy de chamado só mostra a empresa inteira para admin_empresa.
//
// Conta nova, sem empresa, continua virando técnico. É o cadastro solto,
// antes de existir empresa, e o padrão da coluna já é admin_empresa.

export function decidirVinculoTecnico(perfil, tecnico) {
  if (!perfil) return { acao: 'criar' };

  if (perfil.tipo_usuario === 'admin_global') {
    return {
      acao: 'recusar',
      motivo: 'Este e-mail é de um administrador da plataforma. Use outro e-mail para o técnico.',
    };
  }

  if (perfil.tipo_usuario === 'admin_empresa') {
    if (!perfil.empresa_id) return { acao: 'tornar_tecnico' };
    if (perfil.empresa_id !== tecnico.empresa_id) {
      return {
        acao: 'recusar',
        motivo: 'Este e-mail já pertence a outra conta. Use outro e-mail para o técnico ou contate o suporte.',
      };
    }
    return { acao: 'manter_admin' };
  }

  if (perfil.tipo_usuario === 'tecnico') {
    const mesmaEmpresa = !perfil.empresa_id || perfil.empresa_id === tecnico.empresa_id;
    const mesmoTecnico = !perfil.tecnico_id || perfil.tecnico_id === tecnico.id;
    if (mesmaEmpresa && mesmoTecnico) return { acao: 'tornar_tecnico' };
  }

  return {
    acao: 'recusar',
    motivo: 'Este e-mail já pertence a outra conta. Use outro e-mail para o técnico ou contate o suporte.',
  };
}

-- A senha do técnico grava tipo_usuario = 'tecnico' no perfil do mesmo
-- e-mail. O dono da empresa também é admin_empresa e, se a ficha de técnico
-- usa o e-mail dele, o próximo "salvar senha" rebaixa a conta. Aí a policy
-- chamado_select passa a devolver só o chamado daquele tecnico_id.
--
-- Conta sem empresa (o cadastro solto, que já nasce admin_empresa por
-- padrão) continua podendo virar técnico. Quem já tem empresa não perde
-- o papel por esse caminho. O SQL do painel roda como postgres e segue
-- podendo corrigir um papel na mão.

create or replace function profiles_nao_rebaixar_admin()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.tipo_usuario in ('admin_empresa', 'admin_global')
     and old.empresa_id is not null
     and new.tipo_usuario is distinct from old.tipo_usuario
     and current_user not in ('postgres', 'supabase_admin') then
    raise exception 'A conta de administrador da empresa não vira técnico ao vincular a ficha'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_nao_rebaixar_admin on profiles;
create trigger trg_profiles_nao_rebaixar_admin
  before update of tipo_usuario on profiles
  for each row execute function profiles_nao_rebaixar_admin();

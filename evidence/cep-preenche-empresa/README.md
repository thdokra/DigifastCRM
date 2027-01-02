# O CEP preenche o endereço da empresa (#7677)

Capturas de `tests/e2e/cep-preenche-empresa.spec.ts`, em build de produção, banco novo do `supabase/baseline.sql` e consulta real à BrasilAPI.

- ![Nova empresa](01-nova-empresa.png): sair do CEP 01310100 preenche «Avenida Paulista»; o número 1578, digitado antes, fica.
- ![CEP inexistente no celular](02-editar-cep-inexistente-celular.png): em 375 px, o aviso «CEP não encontrado.» aparece sob o campo e «Salvar» continua disponível.
- ![Editar empresa](03-editar-empresa.png): trocar o CEP por 20040-020 troca a rua e mantém o número.

A ficha do paciente da Amigo não foi provada pela tela: exige uma conta Amigo. O comportamento dela está em `app/app/integrations/amigo/_patients.test.tsx`.

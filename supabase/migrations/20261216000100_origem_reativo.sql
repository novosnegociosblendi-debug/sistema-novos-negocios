-- Etiqueta de origem: "Planilha Report" passa a se chamar "Reativo" em todos os terrenos.
update public.terrenos
set origem_lead = 'Reativo'
where origem_lead = 'Planilha Report';

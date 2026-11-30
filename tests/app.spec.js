// Funcionamento do app no aparelho (sem sincronização).
const { test, expect } = require('@playwright/test');
const { openApp, createAlbum, openAlbum, createDance, photo, song } = require('./helpers');

test.describe('álbuns', () => {
  test('cria um álbum com imagem de capa e ele continua lá ao reabrir o app', async ({ page }) => {
    await openApp(page);
    await expect(page.locator('#albumGrid .card')).toHaveCount(0);

    await page.click('#btnNewAlbum');
    await expect(page.locator('#ovAlbum')).toHaveClass(/\bon\b/);
    await page.fill('#formAlbum [name=name]', 'Forró de Salão');
    await page.setInputFiles('#formAlbum [name=cover]', photo('capa.png'));
    await expect(page.locator('#formAlbum .pk-out img')).toHaveCount(1);       // prévia da capa
    await expect(page.locator('#formAlbum .pk-out')).toContainText('capa.png');
    await page.click('#formAlbum button:not([type=button])');

    // abre o álbum novo, vazio, com o aviso de sucesso
    await expect(page.locator('#ovAlbum')).not.toHaveClass(/\bon\b/);
    await expect(page.locator('#pageTitle')).toHaveText('Forró de Salão');
    await expect(page.locator('#toastMsg')).toHaveText('Álbum criado');
    await expect(page.locator('#danceEmpty')).toContainText('ainda não tem danças');
    await expect(page.locator('#btnNewDance')).toBeVisible();

    // volta para a lista: o cartão mostra a capa e "0 danças"
    await page.click('#btnBack');
    const card = page.locator('#albumGrid .card', { hasText: 'Forró de Salão' });
    await expect(card).toContainText('0 danças');
    expect(await card.locator('img').getAttribute('src')).toMatch(/^data:image\/png;base64,/);

    // fecha e abre o app: o álbum e a capa continuam
    await page.reload();
    await expect(card).toHaveCount(1);
    expect(await card.locator('img').getAttribute('src')).toMatch(/^data:image\/png;base64,/);
  });

  test('cria um álbum sem capa: usa a foto da primeira dança', async ({ page }) => {
    await openApp(page);
    await createAlbum(page, 'Quadrilha');
    await page.click('#btnBack');
    const card = page.locator('#albumGrid .card', { hasText: 'Quadrilha' });
    await expect(card.locator('img')).toHaveCount(0);        // sem foto: mostra o ícone
    await card.click();
    await createDance(page, 'Baião');
    await page.click('#btnBack');
    await expect(card.locator('img')).toHaveCount(1);        // agora usa a foto da dança
    await expect(card).toContainText('1 dança');
  });

  test('valida o nome do novo álbum', async ({ page }) => {
    await openApp(page);
    await createAlbum(page, 'Quadrilha');
    await page.click('#btnBack');
    await page.click('#btnNewAlbum');
    const save = page.locator('#formAlbum button:not([type=button])');
    await save.click();
    await expect(page.locator('#aErr')).toContainText('Digite o nome');
    await page.fill('#formAlbum [name=name]', 'ab');
    await save.click();
    await expect(page.locator('#aErr')).toContainText('pelo menos 3 letras');
    await page.fill('#formAlbum [name=name]', '  quadrilha ');
    await save.click();
    await expect(page.locator('#aErr')).toContainText('Já existe');
  });

  test('cria, renomeia e exclui um álbum, e restaura pela lixeira', async ({ page }) => {
    await openApp(page);
    await createAlbum(page, 'Samba');
    await page.click('#btnEditAlbum');
    await page.fill('#formEditAlbum [name=name]', 'Samba de Roda');
    await page.click('#formEditAlbum button:not([type=button])');
    await expect(page.locator('#pageTitle')).toHaveText('Samba de Roda');

    await page.click('#btnEditAlbum');
    await page.click('#btnDelAlbum');
    await page.click('#cfYes');
    await expect(page.locator('#albumGrid .card', { hasText: 'Samba de Roda' })).toHaveCount(0);

    await page.click('#btnSettings');
    await expect(page.locator('#btnTrash')).toContainText('Lixeira (1)');
    await page.click('#btnTrash');
    await page.locator('.trash-row', { hasText: 'Samba de Roda' }).getByText('Restaurar').click();
    await page.locator('#ovTrash [data-close]').click();
    await expect(page.locator('#albumGrid .card', { hasText: 'Samba de Roda' })).toHaveCount(1);
  });
});

test.describe('danças', () => {
  test('cadastro em 3 passos com validação de cada passo', async ({ page }) => {
    await openApp(page);
    await createAlbum(page, 'Quadrilha');
    await page.click('#btnNewDance');
    await expect(page.locator('#stepLabel')).toHaveText('Passo 1 de 3');
    await page.click('#dNext');
    await expect(page.locator('#dErr')).toContainText('Digite o nome');
    await page.fill('#formDance [name=name]', 'Baião');
    await page.click('#dNext');
    await expect(page.locator('#stepLabel')).toHaveText('Passo 2 de 3');
    await page.click('#dNext');
    await expect(page.locator('#dErr')).toContainText('foto');
    await page.setInputFiles('#formDance [name=photo]', { name: 'nota.txt', mimeType: 'text/plain', buffer: Buffer.from('x') });
    await expect(page.locator('#formDance [name=photo]').locator('..').locator('.pk-out')).toContainText('não é uma foto');
    await page.setInputFiles('#formDance [name=photo]', photo());
    await page.click('#dNext');
    await expect(page.locator('#stepLabel')).toHaveText('Passo 3 de 3');
    await page.click('#dNext');
    await expect(page.locator('#dErr')).toContainText('música');
    await page.setInputFiles('#formDance [name=audio]', song());
    await page.click('#dNext');
    await expect(page.locator('#danceGrid .card', { hasText: 'Baião' })).toHaveCount(1);
  });

  test('toque duplo em Salvar cria a dança só uma vez', async ({ page }) => {
    await openApp(page);
    await createAlbum(page, 'Quadrilha');
    await page.click('#btnNewDance');
    await page.fill('#formDance [name=name]', 'Xaxado');
    await page.click('#dNext');
    await page.setInputFiles('#formDance [name=photo]', photo());
    await page.click('#dNext');
    await page.setInputFiles('#formDance [name=audio]', song());
    await page.dblclick('#dNext');
    await expect(page.locator('#ovDance')).not.toHaveClass(/\bon\b/);
    await expect(page.locator('#danceGrid .card', { hasText: 'Xaxado' })).toHaveCount(1);
  });

  test('não aceita dois nomes iguais, mesmo com acento e maiúsculas diferentes', async ({ page }) => {
    await openApp(page);
    await createAlbum(page, 'Quadrilha');
    await createDance(page, 'Baião');
    await page.click('#btnNewDance');
    await page.fill('#formDance [name=name]', 'BAIAO');
    await page.click('#dNext');
    await expect(page.locator('#dErr')).toContainText('Já existe');
  });

  test('excluir e desfazer', async ({ page }) => {
    await openApp(page);
    await createAlbum(page, 'Quadrilha');
    await createDance(page, 'Baião');
    await page.click('#btnEditMode');
    await page.locator('.cardwrap', { hasText: 'Baião' }).getByRole('button', { name: 'Excluir', exact: true }).click();
    await expect(page.locator('#danceGrid .card')).toHaveCount(0);
    await page.click('#toastUndo');
    await expect(page.locator('#danceGrid .card', { hasText: 'Baião' })).toHaveCount(1);
  });

  test('editar nome da dança', async ({ page }) => {
    await openApp(page);
    await createAlbum(page, 'Quadrilha');
    await createDance(page, 'Baião');
    await page.click('#btnEditMode');
    await page.locator('.cardwrap', { hasText: 'Baião' }).getByRole('button', { name: 'Editar', exact: true }).click();
    await page.fill('#formEditDance [name=name]', 'Baião de Dois');
    await page.click('#formEditDance button:not([type=button])');
    await expect(page.locator('#danceGrid .card', { hasText: 'Baião de Dois' })).toHaveCount(1);
  });

  test('abre a dança em tela cheia e fecha', async ({ page }) => {
    await openApp(page);
    await createAlbum(page, 'Quadrilha');
    await createDance(page, 'Baião');
    await createDance(page, 'Xote');
    await page.locator('#danceGrid .card', { hasText: 'Baião' }).click();
    await expect(page.locator('#immersive')).toHaveClass(/\bon\b/);
    await expect(page.locator('#imCount')).toHaveText('1 de 2');
    await expect(page.locator('#btnPrev')).toBeDisabled();
    await page.click('#btnNext');
    await expect(page.locator('#imTitle')).toHaveText('Xote');
    await page.click('#btnClose');
    await expect(page.locator('#immersive')).not.toHaveClass(/\bon\b/);
  });
});

test('pesquisa encontra álbuns e danças sem ligar para acentos', async ({ page }) => {
  await openApp(page);
  await createAlbum(page, 'Quadrilha');
  await createDance(page, 'Baião');
  await page.click('#btnBack');
  await page.fill('#search', 'baiao');
  await expect(page.locator('#albumGrid .card')).toHaveCount(1);
  await expect(page.locator('#albumGrid .card')).toContainText('Baião');
  await page.fill('#search', 'zzz');
  await expect(page.locator('#albumsEmpty')).toBeVisible();
});

test('dados ficam salvos ao fechar e abrir o app', async ({ page }) => {
  await openApp(page);
  await createAlbum(page, 'Samba');
  await createDance(page, 'Samba de Roda');
  await page.reload();
  await expect(page.locator('#albumGrid .card', { hasText: 'Samba' })).toContainText('1 dança');
  await openAlbum(page, 'Samba');
  const src = await page.locator('#danceGrid .card img').getAttribute('src');
  expect(src).toMatch(/^data:image\/png;base64,/);
});

test('ajustes ficam salvos ao fechar e abrir o app', async ({ page }) => {
  await openApp(page);
  await page.click('#btnSettings');
  await page.click('#btnBigger');
  await page.click('#endMode [data-mode=next]');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-size', 'xlarge');
  await page.click('#btnSettings');
  await expect(page.locator('#sizeName')).toHaveText('Muito grande');
  await expect(page.locator('#endMode [data-mode=next]')).toHaveAttribute('aria-pressed', 'true');
});

test('botão Voltar do Android fecha a janela aberta, depois volta aos álbuns', async ({ page }) => {
  await openApp(page);
  await createAlbum(page, 'Quadrilha');
  await page.click('#btnEditAlbum');
  await page.evaluate(() => window.__capEmit('backButton'));
  await expect(page.locator('#ovEditAlbum')).not.toHaveClass(/\bon\b/);
  await page.evaluate(() => window.__capEmit('backButton'));
  await expect(page.locator('#pageTitle')).toHaveText('Álbuns');
  await page.evaluate(() => window.__capEmit('backButton'));
  expect(await page.evaluate(() => window.__exited)).toBe(true);
});

test('app começa sem nenhum álbum', async ({ page }) => {
  await openApp(page);
  await expect(page.locator('#albumGrid .card')).toHaveCount(0);
  await expect(page.locator('#albumsEmpty')).toContainText('Ainda não há álbuns');
});

test('fora do Android (navegador) o app funciona sem salvar', async ({ page }) => {
  await openApp(page, { native: false });
  await createAlbum(page, 'Quadrilha');
  await createDance(page, 'Baião');
  await expect(page.locator('#danceGrid .card', { hasText: 'Baião' })).toHaveCount(1);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const { chatId, eligibleMenu, filesAreSafe, dialogMatches, FILE_LABEL } = require('../cleaner');

const ID = '00000000-0000-4000-8000-000000000001';
test('only ordinary chat paths are recognized', () => {
    assert.equal(chatId('/c/' + ID), ID);
    assert.equal(chatId('/g/g-example/c/' + ID), null);
    assert.equal(chatId('/g/g-p-example/c/' + ID), null);
    assert.equal(chatId('/c/not-a-uuid'), null);
});
test('menu requires positive archive action and individual delete', () => {
    assert.equal(eligibleMenu(['ArchivarA', 'Mover a un proyecto', 'Eliminar']), true);
    assert.equal(eligibleMenu(['Desarchivar', 'Mover a un proyecto', 'Eliminar']), false);
    assert.equal(eligibleMenu(['Archivar', 'Eliminar']), false);
    assert.equal(eligibleMenu(['Archivar', 'Mover a un proyecto', 'Eliminar', 'Eliminar']), false);
});
const button = {kind: 'button', label: FILE_LABEL, ariaChecked: 'false', dataState: 'unchecked'};
const input = {kind: 'input', label: FILE_LABEL, checked: false, indeterminate: false};
test('both checkbox representations must agree and be unchecked', () => {
    assert.equal(filesAreSafe([button, input], true), true);
    assert.equal(filesAreSafe([{...button, ariaChecked: 'true'}, input], true), false);
    assert.equal(filesAreSafe([button, {...input, checked: true}], true), false);
    assert.equal(filesAreSafe([button, {...input, indeterminate: true}], true), false);
    assert.equal(filesAreSafe([input], true), false);
    assert.equal(filesAreSafe([], true), false);
    assert.equal(filesAreSafe([], false), true);
});
test('dialog must be recognizable and reject explicit different titles', () => {
    assert.equal(dialogMatches('¿Eliminar chat?Se eliminará Ejemplo de forma permanente. Esta acción no se puede deshacer.', 'Ejemplo'), true);
    assert.equal(dialogMatches('¿Eliminar chat?Se eliminará Otro de forma permanente. Esta acción no se puede deshacer.', 'Ejemplo'), false);
    assert.equal(dialogMatches('¿Eliminar chat?Esta acción no se puede deshacer.', 'Ejemplo'), true);
    assert.equal(dialogMatches('Eliminar todos los chats', 'Ejemplo'), false);
});

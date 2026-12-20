import assert from 'node:assert/strict';
import test from 'node:test';
import {filmEntries, filmImageCount, filmImages, videographyEntries} from '../../src/pages/portfolio/media/media.ts';
import {resolvePhotoSelection} from '../../src/pages/portfolio/photography/usePhotoSelection.ts';

test('photo links navigate within the filter, falling back to all work only for mismatches', () => {
    const all = [{id: 'one'}, {id: 'two'}, {id: 'three'}];
    const category = all.slice(1);
    const match = resolvePhotoSelection('three', category, all);
    assert.equal(match.items, category);
    assert.equal(match.index, 1);
    const fallback = resolvePhotoSelection('one', category, all);
    assert.equal(fallback.items, all);
    assert.equal(fallback.index, 0);
    assert.equal(resolvePhotoSelection('two', [], all).index, 1);
    assert.equal(resolvePhotoSelection('three', all, all).index, 2);
    for (const unknown of ['missing', '', null]) {
        assert.equal(resolvePhotoSelection(unknown, category, all), null);
        assert.equal(resolvePhotoSelection(unknown, all, all), null);
    }
});

const thumbnail = {src: 'thumbnail.webp', alt: 'Film image'};
const poster = {src: 'art.jpg', kind: 'Poster'};
const still = {src: 'still.jpg', kind: 'Still'};
const film = {slug: 'example', title: 'Example', thumbnail, posters: [poster], screenshots: [still]};
const empty = {slug: 'upcoming', thumbnail: null, posters: [], screenshots: []};

test('film galleries put the thumbnail first and retain authored poster and still order', () => {
    const images = filmImages(film);
    assert.deepEqual(images, [{...thumbnail, title: 'Example — film still', kind: 'Still'}, poster, still]);
    assert.equal(images[1], poster);
    assert.equal(images[2], still);
    assert.equal(thumbnail.title, undefined);
    assert.deepEqual(filmImages({...film, thumbnail: null}), [poster, still]);
    assert.deepEqual(filmImages(empty), []);
});

test('film button counts match viewer lengths with every combination of optional media', () => {
    for (const image of [thumbnail, null]) {
        for (const posters of [[], [poster]]) {
            for (const screenshots of [[], [still]]) {
                const item = {...film, thumbnail: image, posters, screenshots};
                assert.equal(filmImageCount(item), filmImages(item).length);
            }
        }
    }
});

test('featured film remains in its own collection at its authored position', () => {
    const link = {url: 'https://example.com/', label: 'Read more'};
    const entries = filmEntries({featuredFilm: film.slug, collections: [
        {title: 'First', films: [empty], link: null},
        {title: 'Second', films: [film], link},
    ]});
    assert.deepEqual(entries.map(entry => entry.collection), ['First', 'Second']);
    assert.equal(entries[1].work, film);
    assert.equal(entries[1].link, link);
});

test('videography preserves group context and order, excluding experience from playback', () => {
    const work = {slug: 'channel'};
    const lead = {slug: 'commission'};
    const nested = {slug: 'nested'};
    const link = {url: 'https://example.com/'};
    const entries = videographyEntries({sections: [
        {kind: 'experience'},
        {kind: 'channel', title: 'Channel', description: 'Intro', link, items: [work], groups: []},
        {kind: 'commissions', title: 'Clients', link, items: [], groups: [
            {title: 'Group', description: 'Details', link: null, items: [lead], collections: [
                {title: 'Collection', items: [nested]},
            ]},
        ]},
    ]});
    assert.deepEqual(entries, [
        {work, collection: 'Channel', description: 'Intro', link},
        {work: lead, collection: 'Group', description: 'Details', link},
        {work: nested, collection: 'Group · Collection', description: 'Details', link},
    ]);
});

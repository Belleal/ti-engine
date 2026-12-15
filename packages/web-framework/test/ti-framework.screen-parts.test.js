/*
 * The ti-engine is an open source, free to use—both for personal and commercial projects—framework for the creation of microservice-based solutions using node.js.
 * Copyright © 2021-2026 Boris Kostadinov <kostadinov.boris@gmail.com>
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
*/

/*
 * The two toolbox helpers the screen parts come with (1.64.0, CA-620): the keys a tab list answers, and the language
 * tabs on a field. Each was written per screen in an application, and its copies had drifted: one focused its tabs by
 * an id scheme of its own, one by a data attribute, and a third answered no key at all.
 */

const { describe, it } = require( "node:test" );
const assert = require( "node:assert/strict" );

const { loadTiFramework } = require( "./helpers/ti-framework-sandbox.js" );

/**
 * A tab list as the browser would hand it to a key handler: tabs that redraw from the key chosen, and a focus to read.
 *
 * @method
 * @param {string[]} keys
 * @param {string} open
 * @returns {{list: Object, tabs: Object[], focused: function(): (string|null), open: function(string): void}}
 * @private
 */
function tabListOf( keys, open ) {
    let focused = null;
    const tabs = keys.map( ( key ) => ( {
        key: key,
        selected: key === open,
        focus() {
            focused = key;
        }
    } ) );
    const list = {
        // The redraw an x-for makes: the tabs answer from the key open now, never from the one that had the focus.
        querySelector: ( selector ) => ( selector === "[role='tab'][aria-selected='true']" ) ? tabs.find( ( tab ) => tab.selected ) || null : null
    };
    return {
        list: list,
        tabs: tabs,
        focused: () => focused,
        open: ( key ) => tabs.forEach( ( tab ) => {
            tab.selected = tab.key === key;
        } )
    };
}

/**
 * A key pressed on a tab of the list.
 *
 * @method
 * @param {string} key
 * @param {Object|null} list
 * @param {Object} [modifiers] - altKey, ctrlKey, metaKey or shiftKey held with it.
 * @returns {{key: string, defaultPrevented: boolean, currentTarget: Object, preventDefault: function(): void}}
 * @private
 */
function keyOn( key, list, modifiers = {} ) {
    // A tab is always in a list; one the test does not watch has no tabs to focus.
    const owner = list || { querySelector: () => null };
    const tab = { closest: ( selector ) => ( selector === "[role='tablist']" ) ? owner : null };
    return {
        key: key,
        ...modifiers,
        defaultPrevented: false,
        target: tab,
        currentTarget: tab,
        preventDefault() {
            this.defaultPrevented = true;
        }
    };
}

/**
 * The toolbox, with Alpine's next tick run at once, as the page runs it after the redraw.
 *
 * @method
 * @returns {Object}
 * @private
 */
function toolbox() {
    const { stores, sandbox } = loadTiFramework();
    sandbox.Alpine.nextTick = ( callback ) => callback();
    return stores.tiToolbox;
}

describe( "tiToolbox.onTabListKey (1.64.0, CA-620)", () => {

    const KEYS = [ "details", "career", "history", "audit" ];

    it( "moves along the tabs with the arrows, wrapping at either end, and to the first and last with Home and End", () => {
        const cases = [
            [ "details", "ArrowRight", "career" ], [ "audit", "ArrowRight", "details" ],
            [ "career", "ArrowLeft", "details" ], [ "details", "ArrowLeft", "audit" ],
            [ "history", "Home", "details" ], [ "career", "End", "audit" ]
        ];
        for ( const [ open, key, expected ] of cases ) {
            const chosen = [];
            const result = toolbox().onTabListKey( keyOn( key, null ), KEYS, open, ( next ) => chosen.push( next ) );
            assert.equal( result, expected, `${ key } from ${ open }` );
            assert.deepEqual( chosen, [ expected ], `${ key } from ${ open } opens the tab it reaches` );
        }
    } );

    it( "takes the focus to the tab open after the redraw, and keeps the browser from scrolling the page", () => {
        const tabList = tabListOf( KEYS, "details" );
        const event = keyOn( "End", tabList.list );
        toolbox().onTabListKey( event, KEYS, "details", ( next ) => tabList.open( next ) );
        assert.equal( tabList.focused(), "audit" );
        assert.equal( event.defaultPrevented, true );
    } );

    it( "leaves every other key to the browser, so Tab goes on into the panel and Enter still presses the tab", () => {
        for ( const key of [ "Tab", "Enter", " ", "ArrowDown", "ArrowUp", "a" ] ) {
            const chosen = [];
            const event = keyOn( key, null );
            assert.equal( toolbox().onTabListKey( event, KEYS, "career", ( next ) => chosen.push( next ) ), undefined, key );
            assert.deepEqual( chosen, [], key );
            assert.equal( event.defaultPrevented, false, key );
        }
    } );

    it( "leaves a key held with Alt, Ctrl, Cmd or Shift to the browser: Alt with an arrow is Back or Forward", () => {
        for ( const modifier of [ "altKey", "ctrlKey", "metaKey", "shiftKey" ] ) {
            for ( const key of [ "ArrowLeft", "ArrowRight", "Home", "End" ] ) {
                const chosen = [];
                const event = keyOn( key, null, { [ modifier ]: true } );
                assert.equal( toolbox().onTabListKey( event, KEYS, "career", ( next ) => chosen.push( next ) ), undefined, `${ modifier } ${ key }` );
                assert.deepEqual( chosen, [], `${ modifier } ${ key }` );
                assert.equal( event.defaultPrevented, false, `${ modifier } ${ key }` );
            }
        }
    } );

    it( "finds the list through the tab when the handler is bound above it, on the field that holds it", () => {
        const tabList = tabListOf( KEYS, "details" );
        const event = keyOn( "ArrowRight", tabList.list );
        // The field: no tab list above it, so `closest` from the handler's element finds nothing.
        event.currentTarget = { closest: () => null };
        toolbox().onTabListKey( event, KEYS, "details", ( next ) => tabList.open( next ) );
        assert.equal( tabList.focused(), "career" );
    } );

    it( "leaves a key pressed in the text box beside the tabs to the box, when the handler is bound on the field holding both", () => {
        const tabList = tabListOf( KEYS, "details" );
        const chosen = [];
        for ( const key of [ "ArrowLeft", "ArrowRight", "Home", "End" ] ) {
            const event = keyOn( key, tabList.list );
            // The text box: no tab list above it. The handler is the field's, so it hears the box's keys.
            event.target = { closest: () => null };
            event.currentTarget = { closest: () => null };
            assert.equal( toolbox().onTabListKey( event, KEYS, "details", ( next ) => chosen.push( next ) ), undefined, key );
            assert.equal( event.defaultPrevented, false, `${ key } kept from the caret` );
        }
        assert.deepEqual( chosen, [] );
        assert.equal( tabList.focused(), null );
    } );

    it( "reads a tab it does not know as the first, and does nothing for a list with no tabs", () => {
        const chosen = [];
        assert.equal( toolbox().onTabListKey( keyOn( "ArrowRight", null ), KEYS, "gone", ( next ) => chosen.push( next ) ), "career" );
        assert.equal( toolbox().onTabListKey( keyOn( "ArrowRight", null ), [], "details", ( next ) => chosen.push( next ) ), undefined );
        assert.deepEqual( chosen, [ "career" ] );
    } );

    it( "answers on a list of two in both directions, so neither arrow is a dead key", () => {
        assert.equal( toolbox().onTabListKey( keyOn( "ArrowRight", null ), [ "en", "bg" ], "en", () => {} ), "bg" );
        assert.equal( toolbox().onTabListKey( keyOn( "ArrowLeft", null ), [ "en", "bg" ], "en", () => {} ), "bg" );
    } );

    it( "waits for the next tick when Alpine has none, rather than focusing a tab the redraw has not drawn", async () => {
        const { stores } = loadTiFramework();
        const tabList = tabListOf( KEYS, "details" );
        stores.tiToolbox.onTabListKey( keyOn( "ArrowRight", tabList.list ), KEYS, "details", ( next ) => tabList.open( next ) );
        assert.equal( tabList.focused(), null, "not yet" );
        await new Promise( ( resolve ) => setTimeout( resolve, 5 ) );
        assert.equal( tabList.focused(), "career" );
    } );

} );

describe( "tiToolbox.languageTabs (1.64.0, CA-620)", () => {

    it( "gives each language a tab naming the field it switches, with one Tab stop, the language shown", () => {
        const tabs = toolbox().languageTabs( { languages: [ "en", "bg" ], shown: "bg", panelId: "site-name-3" } );
        assert.deepEqual( tabs.map( ( tab ) => ( { ...tab } ) ), [
            { language: "en", code: "EN", id: "site-name-3-tab-en", controls: "site-name-3", selected: "false", tabindex: "-1", classes: "" },
            { language: "bg", code: "BG", id: "site-name-3-tab-bg", controls: "site-name-3", selected: "true", tabindex: "0", classes: "is-active" }
        ] );
    } );

    it( "marks each language's dot as the screen says, and takes the code a screen gives it", () => {
        const states = { en: "filled", bg: "missing" };
        const tabs = toolbox().languageTabs( {
            languages: [ "en", "bg" ], shown: "en", panelId: "p", stateOf: ( language ) => states[ language ], codeOf: ( language ) => `${ language }!`
        } );
        assert.deepEqual( tabs.map( ( tab ) => tab.classes ), [ "is-active is-filled", "is-missing" ] );
        assert.deepEqual( tabs.map( ( tab ) => tab.code ), [ "en!", "bg!" ] );
    } );

    it( "keeps one Tab stop when the field shows a language its list lacks, and draws nothing for no languages", () => {
        const tabs = toolbox().languageTabs( { languages: [ "en", "bg" ], shown: "de", panelId: "p" } );
        assert.deepEqual( tabs.map( ( tab ) => tab.tabindex ), [ "0", "-1" ] );
        assert.deepEqual( toolbox().languageTabs( { languages: undefined, shown: "en", panelId: "p" } ).length, 0 );
    } );

    it( "goes with onTabListKey: the keys move along the same languages", () => {
        const tools = toolbox();
        const languages = [ "en", "bg", "de" ];
        let shown = "en";
        const keys = tools.languageTabs( { languages: languages, shown: shown, panelId: "p" } ).map( ( tab ) => tab.language );
        tools.onTabListKey( keyOn( "End", null ), keys, shown, ( next ) => {
            shown = next;
        } );
        assert.equal( shown, "de" );
        assert.equal( tools.languageTabs( { languages: languages, shown: shown, panelId: "p" } )[ 2 ].selected, "true" );
    } );

} );

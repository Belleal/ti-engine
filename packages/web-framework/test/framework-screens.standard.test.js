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

/**
 * Covers the framework's own screens on the screen standard (1.66.0, CA-626). What's new, Send feedback and Feedback
 * were drawn from classes of their own (1.56.0, CA-528), so they read as three screens beside an application's: a
 * panel padded by its own rule, a Send button inside the form, filters as a row of loose buttons, a sender as a bold
 * line. They are a reading page, a form and a list now, built from the parts every screen is: these tests hold each to
 * its type, and the rules left for their own content to the tokens the parts are held to.
 */

const { describe, it } = require( "node:test" );
const assert = require( "node:assert/strict" );
const fs = require( "node:fs" );
const path = require( "node:path" );

const { tokenize, attributeOf } = require( "./helpers/markup.js" );

const FRAGMENTS = path.join( __dirname, "..", "bin", "static", "fragments" );
const stylesheet = fs.readFileSync( path.join( __dirname, "..", "bin", "static", "scripts", "ti-framework.css" ), "utf8" );
const withoutComments = ( css ) => css.replace( /\/\*[\s\S]*?\*\//g, "" );
// The screen parts, which test/shared-components.test.js holds to tokens only, from the first of their headings on.
const PARTS_MARK = "(1.64.0, CA-620) ----------";
const parts = withoutComments( stylesheet.slice( stylesheet.lastIndexOf( "/*", stylesheet.indexOf( PARTS_MARK ) ) ) );
const beforeParts = withoutComments( stylesheet.slice( 0, stylesheet.lastIndexOf( "/*", stylesheet.indexOf( PARTS_MARK ) ) ) );

const SCREENS = Object.freeze( {
    "frame-whats-new.html": "reading",
    "frame-send-feedback.html": "form",
    "frame-feedback-inbox.html": "list"
} );

// The classes the three screens drew before 1.66.0 and no longer do. A rule left for one is dead weight, and a fragment
// that takes one back has left the standard.
const RETIRED = [ "ti-whats-new-meta", "ti-whats-new-version", "ti-feedback-form", "ti-feedback-label", "ti-feedback-remaining",
    "ti-feedback-actions", "ti-feedback-sent-title", "ti-feedback-sent-text", "ti-feedback-anonymous", "ti-feedback-anonymous-name",
    "ti-feedback-anonymous-hint", "ti-feedback-filters", "ti-feedback-statuses", "ti-feedback-filter-label", "ti-feedback-none",
    "ti-feedback-item-head", "ti-feedback-item-sender", "ti-feedback-item-date" ];

/**
 * A fragment's opening tags, each with its name, class list and the class lists of the elements around it.
 *
 * @method
 * @param {string} file
 * @returns {Array<{name: string, tag: string, classes: string[], within: string[][]}>}
 * @private
 */
function elementsOf( file ) {
    const stack = [];
    const elements = [];
    for ( const token of tokenize( fs.readFileSync( path.join( FRAGMENTS, file ), "utf8" ) ) ) {
        if ( token.type === "close" ) {
            const at = stack.map( ( entry ) => entry.name ).lastIndexOf( token.name );
            if ( at >= 0 ) {
                stack.length = at;
            }
        } else if ( token.type === "open" ) {
            const classes = ( attributeOf( token.tag, "class" ) || "" ).split( /\s+/ ).filter( Boolean );
            elements.push( { name: token.name, tag: token.tag, classes: classes, within: stack.map( ( entry ) => entry.classes ) } );
            if ( !token.selfClosing ) {
                stack.push( { name: token.name, classes: classes } );
            }
        }
    }
    return elements;
}

const has = ( element, ...classes ) => classes.every( ( name ) => element.classes.includes( name ) );
const inside = ( element, ...classes ) => element.within.some( ( list ) => classes.every( ( name ) => list.includes( name ) ) );
// The screens' own classes: what the parts do not already draw.
const ownClass = ( name ) => /^ti-(?:whats-new|send-feedback|feedback)(?:-|$)/.test( name );

describe( "the framework's own screens on the standard (1.66.0, CA-626)", () => {

    it( "names its type on each screen's root, as an application's screens do", () => {
        for ( const [ file, type ] of Object.entries( SCREENS ) ) {
            const root = elementsOf( file )[ 0 ];
            assert.ok( has( root, "ti-page" ), `${ file }: the root is the page` );
            assert.equal( attributeOf( root.tag, "data-screen-type" ), type, file );
        }
    } );

    it( "opens each with the page head: the eyebrow, the title and the subtitle in the head's text", () => {
        for ( const file of Object.keys( SCREENS ) ) {
            const elements = elementsOf( file );
            for ( const part of [ "ti-page-eyebrow", "ti-page-title", "ti-page-subtitle" ] ) {
                const found = elements.filter( ( element ) => has( element, part ) );
                assert.equal( found.length, 1, `${ file }: one ${ part }` );
                assert.ok( inside( found[ 0 ], "ti-page-head-text" ) && inside( found[ 0 ], "ti-page-head" ), `${ file }: ${ part } in the head` );
            }
        }
    } );

    it( "heads every card with the framework's bar head, and draws no panel of its own", () => {
        for ( const file of Object.keys( SCREENS ) ) {
            const elements = elementsOf( file );
            const heads = elements.filter( ( element ) => has( element, "ti-panel-head" ) );
            assert.ok( heads.length > 0, file );
            for ( const head of heads ) {
                assert.ok( has( head, "bar" ), `${ file }: a card head pads itself` );
                assert.ok( inside( head, "ti-card" ), `${ file }: a head sits in a card` );
            }
            assert.deepEqual( elements.filter( ( element ) => has( element, "ti-panel" ) ).map( ( element ) => element.tag ), [], `${ file }: cards, not panels` );
        }
    } );

    it( "sends feedback from the action bar at the foot of the form, its one primary action", () => {
        const elements = elementsOf( "frame-send-feedback.html" );
        const bars = elements.filter( ( element ) => has( element, "ti-action-bar" ) );
        assert.equal( bars.length, 1 );
        const primary = elements.filter( ( element ) => element.name === "button" && has( element, "ti-btn", "primary" ) );
        assert.equal( primary.length, 1 );
        assert.ok( inside( primary[ 0 ], "ti-action-bar-actions" ) && inside( primary[ 0 ], "ti-action-bar" ) );
        assert.equal( attributeOf( primary[ 0 ].tag, "@click" ), "send()" );
        const status = elements.filter( ( element ) => has( element, "ti-action-bar-status" ) );
        assert.equal( attributeOf( status[ 0 ].tag, "x-text" ), "remainingText", "the bar's status is the characters left" );
        // Thanks is the empty state's: a title, a line, and the way back to the form.
        const sent = elements.filter( ( element ) => inside( element, "ti-feedback-sent" ) );
        for ( const part of [ "ti-empty-state", "ti-empty-state-title", "ti-empty-state-desc" ] ) {
            assert.ok( sent.some( ( element ) => has( element, part ) ), part );
        }
    } );

    it( "filters the list on the toolbar, and names each item's sender with the person chip", () => {
        const elements = elementsOf( "frame-feedback-inbox.html" );
        const segmented = elements.find( ( element ) => has( element, "ti-segmented" ) );
        assert.ok( segmented && inside( segmented, "ti-card", "ti-toolbar" ), "the status filter is on the toolbar card" );
        const labelledBy = attributeOf( segmented.tag, "aria-labelledby" );
        assert.ok( elements.some( ( element ) => attributeOf( element.tag, "id" ) === labelledBy && has( element, "ti-toolbar-label" ) ), "named by its label" );
        assert.ok( elements.some( ( element ) => element.name === "button" && has( element, "ti-segmented-item" ) && attributeOf( element.tag, "x-bind:aria-pressed" ) !== null ) );
        const kind = elements.find( ( element ) => attributeOf( element.tag, "id" ) === "ti-feedback-kind-filter" );
        assert.ok( kind && inside( kind, "ti-toolbar" ), "the kind filter is on the toolbar too" );
        const person = elements.find( ( element ) => has( element, "ti-person" ) );
        assert.ok( person && inside( person, "ti-feedback-item" ) && inside( person, "ti-panel-head", "bar" ) );
        const avatar = elements.find( ( element ) => has( element, "ti-avatar" ) );
        assert.equal( attributeOf( avatar.tag, "aria-hidden" ), "true", "the name beside it says who it is" );
        // Loading, nothing sent yet and nothing matching are each the empty state in a card.
        const empty = elements.filter( ( element ) => has( element, "ti-empty-state" ) );
        assert.equal( empty.length, 3 );
        assert.ok( empty.every( ( element ) => inside( element, "ti-card" ) ) );
    } );

    it( "draws none of the classes the screens had before", () => {
        for ( const file of Object.keys( SCREENS ) ) {
            const used = new Set( elementsOf( file ).flatMap( ( element ) => element.classes ) );
            assert.deepEqual( RETIRED.filter( ( name ) => used.has( name ) ), [], file );
        }
        assert.deepEqual( RETIRED.filter( ( name ) => new RegExp( `\\.${ name }(?![\\w-])` ).test( withoutComments( stylesheet ) ) ), [], "no rule is left for one" );
    } );

    it( "draws the screens' own content in tokens only, among the parts, and leaves no rule a screen does not use", () => {
        const used = new Set( Object.keys( SCREENS ).flatMap( ( file ) => elementsOf( file ).flatMap( ( element ) => element.classes ) ).filter( ownClass ) );
        const ruled = ( css ) => new Set( [ ...css.matchAll( /\.(ti-(?:whats-new|send-feedback|feedback)[\w-]*)/g ) ].map( ( match ) => match[ 1 ] ) );
        const inParts = ruled( parts );
        // test/shared-components.test.js holds every rule after the parts' mark to tokens; one above it escapes that.
        assert.deepEqual( [ ...used ].filter( ( name ) => !inParts.has( name ) && ruled( beforeParts ).has( name ) ), [], "a screen's rule above the parts" );
        // What's new's notice is a dashboard's, which an application places; it is the one family drawn elsewhere.
        assert.deepEqual( [ ...inParts ].filter( ( name ) => !used.has( name ) ), [], "a rule no screen uses" );
        assert.deepEqual( [ ...ruled( beforeParts ) ].filter( ( name ) => !name.startsWith( "ti-whats-new-notice" ) ), [], "only the notice stays above the parts" );
    } );

    it( "keeps a heading's user agent margins out of a card head, and a toolbar's segmented filter inside the card", () => {
        // An h2 or h3 as the title kept 0.83em and 1em above and below it, two lines more in every head (Chromium).
        assert.match( parts, /\.ti-panel-head-text > \.ti-panel-title:is\( h1, h2, h3, h4, h5, h6 \) \{\s*margin: 0;\s*\}/ );
        // Five statuses ran out of the toolbar at 390px while the control kept its width.
        assert.match( parts, /\.ti-toolbar \.ti-segmented \{\s*flex: 0 1 auto;\s*flex-wrap: wrap;/ );
    } );

    it( "parts a release's notes by a hairline under the first, never above it", () => {
        // The x-for's template stands first in the list, so `:first-child` matched no note and the first one's hairline
        // ran beside the card head's border, a double rule (Chromium, measured).
        assert.match( parts, /\.ti-whats-new-note:first-of-type \{\s*border-top: 0;\s*\}/ );
        assert.doesNotMatch( parts, /\.ti-whats-new-note:first-child/ );
        const list = elementsOf( "frame-whats-new.html" ).filter( ( element ) => has( element, "ti-whats-new-note" ) );
        assert.ok( list.length > 0 && list.every( ( element ) => element.name === "li" ), "each note is a list item, and the list holds no other" );
    } );

    it( "gives the head's text its 360px basis only in a head that is a row", () => {
        // None of the three screens has a help link, so its head is a column, where the basis was a height: the head
        // stood 360px tall over an empty band (Chromium, measured).
        const text = parts.match( /(?:^|\})\s*\.ti-page-head-text \{([^}]*)\}/ );
        assert.ok( text, "the text's rule" );
        assert.doesNotMatch( text[ 1 ], /flex:/ );
        assert.match( parts, /\.ti-page-head:has\( > \.ti-page-head-actions \) > \.ti-page-head-text \{ flex: 1 1 360px; \}/ );
        for ( const file of Object.keys( SCREENS ) ) {
            assert.ok( !elementsOf( file ).some( ( element ) => has( element, "ti-page-head-actions" ) ), `${ file }: a head with no actions` );
        }
    } );

} );

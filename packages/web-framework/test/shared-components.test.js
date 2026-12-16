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
 * Covers the shared components at the end of `ti-framework.css` (1.51.0, CA-479).
 * <br/>
 * They lived in an application's own stylesheet, loaded right after this one, until they moved here unchanged. These
 * tests hold what made the move safe: the section comes after the rules it extends, so the cascade is the one the
 * application had; every token it reads is defined by the framework or given a fallback; it repeats no rule the file
 * already has; and it names no application.
 */

const { describe, it } = require( "node:test" );
const assert = require( "node:assert/strict" );
const fs = require( "node:fs" );
const path = require( "node:path" );

const SCRIPTS = path.join( __dirname, "..", "bin", "static", "scripts" );
const read = ( name ) => fs.readFileSync( path.join( SCRIPTS, name ), "utf8" );
const withoutComments = ( css ) => css.replace( /\/\*[\s\S]*?\*\//g, "" );

const stylesheet = read( "ti-framework.css" );
const SECTION_TITLE = "Shared components (1.51.0, CA-479)";
const sectionStart = stylesheet.lastIndexOf( "/*", stylesheet.indexOf( SECTION_TITLE ) );
const base = withoutComments( stylesheet.slice( 0, sectionStart ) );
const section = withoutComments( stylesheet.slice( sectionStart ) );

// Custom properties a component takes as its input, set on the element that uses it rather than by a theme.
const COMPONENT_INPUTS = new Set( [ "--value", "--share", "--tone", "--tone-soft", "--ti-meter-h", "--ti-grid-cols" ] );

// The screen parts (1.64.0, CA-620), from the first of their headings to the end of the file.
const PARTS_MARK = "(1.64.0, CA-620) ----------";
const partsStart = stylesheet.lastIndexOf( "/*", stylesheet.indexOf( PARTS_MARK ) );
const parts = withoutComments( stylesheet.slice( partsStart ) );

// What a spacing, type or radius value may be made of: a token, a hairline, nothing, or a calc() over a token.
const SCALE_TOKEN = /^var\(\s*--(?:s-\d+|r-(?:xs|sm|md|lg|xl|pill)|fs-[\w]+)\s*\)$/;
const SCALE_PROPERTIES = /^(?:font-size|gap|row-gap|column-gap|padding(?:-[\w-]+)?|margin(?:-[\w-]+)?|border(?:-[\w-]+)?-radius)$/;

/**
 * The values of a declaration's property that are not on the framework's scales: a length that is not a hairline of
 * 1 or 2px, and not 0, auto, inherit, a percentage, a scale token or a calc() over one.
 *
 * @method
 * @param {string} value - The declared value.
 * @returns {string[]}
 * @private
 */
function offScale( value ) {
    // A calc() is on the scale when it reads a scale token; its own numbers are factors of it.
    const flattened = value.replace( /calc\((?:[^()]|\([^()]*\))*\)/g, ( calc ) => ( /var\(\s*--(?:s|r|fs)-/.test( calc ) ? "0" : calc ) );
    return flattened.split( /\s+/ ).filter( ( part ) => part && !( part === "0" || part === "auto" || part === "inherit" || /^-?[12]px$/.test( part ) || /^\d+%$/.test( part ) || SCALE_TOKEN.test( part ) ) );
}

/**
 * Lists every declaration of a stylesheet as [selector, property, value].
 *
 * @method
 * @param {string} css - The stylesheet, comments removed.
 * @returns {string[][]}
 * @private
 */
function declarations( css ) {
    const found = [];
    for ( const match of css.matchAll( /([^{};]+)\{([^{}]*)\}/g ) ) {
        for ( const declaration of match[ 2 ].split( ";" ) ) {
            const at = declaration.indexOf( ":" );
            if ( at > 0 ) {
                found.push( [ match[ 1 ].trim().replace( /\s+/g, " " ), declaration.slice( 0, at ).trim(), declaration.slice( at + 1 ).trim() ] );
            }
        }
    }
    return found;
}

/**
 * Lists the rules of a stylesheet as normalised "selector { declarations }" strings.
 *
 * @method
 * @param {string} css - The stylesheet, comments removed.
 * @returns {string[]}
 * @private
 */
function rules( css ) {
    return [ ...css.matchAll( /([^{}]+)\{([^{}]*)\}/g ) ].map( ( match ) => `${ match[ 1 ].trim().replace( /\s+/g, " " ) } { ${ match[ 2 ].trim().replace( /\s+/g, " " ) } }` );
}

describe( "the shared components in ti-framework.css", () => {

    it( "defines every component an application builds its screens from", () => {
        for ( const selector of [ ".tone-accent", ".ti-stack-2", ".ti-meter", ".ti-meter-fill", ".ti-stat", ".ti-steps", ".ti-legend", ".ti-dot",
            ".ti-segmented", ".ti-chip", ".ti-drawer", ".ti-drawer-scrim", ".ti-banner", ".ti-kbd", ".ti-action-bar", ".ti-sidebar-item-badge" ] ) {
            assert.match( section, new RegExp( `${ selector.replace( ".", "\\." ) }[\\s,{.:]` ), selector );
        }
    } );

    it( "defines the screen parts every screen and module builds from (1.64.0, CA-620)", () => {
        for ( const selector of [ ".ti-page-head-text", ".ti-page-head-actions", ".ti-page-help",
            ".ti-toolbar", ".ti-toolbar-group", ".ti-toolbar-label", ".ti-toolbar-search", ".ti-toolbar-end", ".ti-toolbar-count",
            ".ti-tabs", ".ti-tab", ".ti-tab-count",
            ".ti-settings", ".ti-setting", ".ti-setting-text", ".ti-setting-label", ".ti-setting-desc", ".ti-setting-control",
            ".ti-list-editor", ".ti-list-entry", ".ti-list-entry-name", ".ti-list-actions", ".ti-list-toggle", ".ti-list-edit",
            ".ti-form-issues", ".ti-form-issues-head", ".ti-form-issue", ".ti-form-issue-tag", ".ti-form-issue-text",
            ".ti-lang-field", ".ti-lang-tabs", ".ti-lang-tab", ".ti-lang-tab-dot", ".ti-lang-panel", ".ti-lang-warning",
            ".ti-period", ".ti-period-step", ".ti-period-label", ".ti-period-title", ".ti-period-sub",
            ".ti-week-scroll", ".ti-week", ".ti-week-col-person", ".ti-week-col-count", ".ti-week-day", ".ti-week-day-name", ".ti-week-day-date",
            ".ti-week-row", ".ti-week-count", ".ti-day-state", ".ti-day-state-label",
            ".ti-day-cards", ".ti-day-card", ".ti-day-card-head", ".ti-day-card-name", ".ti-day-card-date", ".ti-day-card-body",
            ".ti-person", ".ti-person-text", ".ti-person-name", ".ti-person-sub", ".ti-faces", ".ti-faces-more",
            ".ti-requests", ".ti-request", ".ti-request-who", ".ti-request-what", ".ti-request-note", ".ti-request-meta", ".ti-request-actions",
            // The slot grid (1.65.0, CA-625): a week of times, for a calendar whose days are marked a slot at a time.
            ".ti-slots-frame", ".ti-slots", ".ti-slots-corner", ".ti-slots-day", ".ti-slots-day-name", ".ti-slots-day-date", ".ti-slots-day-actions",
            ".ti-slots-day-action", ".ti-slots-row", ".ti-slots-time", ".ti-slot", ".ti-slot-mark", ".ti-slot-block", ".ti-slot-block-text", ".ti-slot-block-name",
            ".ti-slot-block-kind", ".ti-slot-choices", ".ti-slot-choice", ".ti-slot-choice-text", ".ti-slot-badge", ".ti-slots-now", ".ti-slots-now-time",
            ".ti-slots-dayswitch", ".ti-slots-dayswitch-day" ] ) {
            assert.match( parts, new RegExp( `${ selector.replace( ".", "\\." ) }[\\s,{.:)]` ), selector );
        }
        assert.match( parts, /\.ti-action-bar\.is-dirty \.ti-action-bar-status/, "the action bar's unsaved state" );
    } );

    it( "keeps a page head's actions inside the head, so they wrap rather than run past it", () => {
        // `flex: none` keeps the group's own width: two 190px controls ran to 392px in a 350px head (Chromium, measured).
        const rule = parts.match( /\.ti-page-head-actions \{([^}]*)\}/ );
        assert.ok( rule, "the actions rule" );
        assert.match( rule[ 1 ], /max-width: 100%/ );
    } );

    it( "draws a slot grid's week, or a day at a time under 600px with the choices' words back, or a week that scrolls (1.65.0)", () => {
        const wide = parts.indexOf( "@container ti-slots ( max-width: 900px )" );
        const narrow = parts.indexOf( "@container ti-slots ( max-width: 600px )" );
        assert.ok( wide > 0 && narrow > wide, "the 600px rules come after the 900px ones, which a container query adds no specificity to override" );
        const phone = parts.slice( narrow, parts.indexOf( "\n}", narrow ) );
        assert.match( phone, /\.ti-slots-dayswitch \{ display: flex; \}/, "the day bar shows" );
        assert.match( phone, /\.ti-slot:not\( \.is-shown \),[\s\S]*?\{ display: none; \}/, "only the cells the screen marks are drawn" );
        assert.match( phone, /\.ti-slot-choice-text \{ display: inline; \}/, "a day has room for the choices' words" );
        assert.match( phone, /\.ti-slots-dayswitch \.ti-period-step \{ width: 44px; height: 44px; \}/, "the day's arrows a thumb's size" );
        // The heads go, and their day actions with them: a grid that does not scroll repeats them in the day bar.
        assert.match( phone, /\.ti-slots-dayswitch \.ti-slots-day-action \{ min-width: 44px; height: 44px; \}/, "the day bar's actions a thumb's size" );
        // A frame that scrolls is no container, so it keeps the week at any width and never meets the rules above.
        assert.match( parts, /\.ti-slots-frame\.scrolls \{ container-type: normal; overflow-x: auto;/ );
        // A mark and the choices swap with the `hidden` attribute, which shows one in the same change that hides the other.
        assert.match( parts, /\.ti-slot-mark\[hidden\],\s*\.ti-slot-choices\[hidden\] \{ display: none; \}/ );
    } );

    it( "draws a slot's badge in a tone of its own, never the slot's it sits in (1.65.0)", () => {
        // Without the reset, a badge with no tone class inherited its slot's: green on a green cell, measured in
        // Chromium. At no specificity, so a tone class on the badge, declared earlier in the file, still wins.
        assert.match( parts, /:where\( \.ti-slot-badge \) \{ --tone: initial; \}/ );
        assert.ok( parts.indexOf( ".tone-danger" ) < parts.indexOf( ":where( .ti-slot-badge )" ), "the tones come first" );
    } );

    it( "draws the screen parts in tokens only: every size of type, space and radius, a 1 or 2px hairline aside", () => {
        const literal = declarations( parts )
            .filter( ( [ , property ] ) => SCALE_PROPERTIES.test( property ) )
            .map( ( [ selector, property, value ] ) => ( { selector, property, value, off: offScale( value ) } ) )
            .filter( ( found ) => found.off.length > 0 )
            .map( ( found ) => `${ found.selector } { ${ found.property }: ${ found.value } }` );
        assert.deepEqual( literal, [] );
    } );

    it( "sets every type size in the shared section on the type scale", () => {
        // The stat's figure was 21px, the drawer's title 23px and its sub-line 12.5px, the banner's title 14px, the
        // sidebar counter 10.5px and the What's new heading 20px: each a size of its own beside a scale of ten (1.64.0).
        const sizes = declarations( section )
            .filter( ( [ , property, value ] ) => property === "font-size" && !( value === "0" || value === "inherit" || /^var\(\s*--fs-[\w]+\s*\)$/.test( value ) ) )
            .map( ( [ selector, , value ] ) => `${ selector } { font-size: ${ value } }` );
        assert.deepEqual( sizes, [] );
    } );

    it( "has the guard above catch what it is there to catch", () => {
        assert.deepEqual( offScale( "14px 20px" ), [ "14px", "20px" ] );
        assert.deepEqual( offScale( "0 var(--s-3)" ), [] );
        assert.deepEqual( offScale( "calc( var(--s-1) * -1.5 )" ), [] );
        assert.ok( offScale( "calc( 100% - 6px )" ).length > 0, "a calc() that reads no token is off the scale" );
        assert.deepEqual( offScale( "-1px" ), [] );
        assert.deepEqual( offScale( "3px" ), [ "3px" ] );
    } );

    it( "comes after the rules it extends, so the cascade is the one it had in a stylesheet loaded after this one", () => {
        for ( const selector of [ ".ti-btn", ".ti-tag", ".ti-status-pill", ".ti-empty-state" ] ) {
            assert.ok( base.includes( `${ selector } {` ) || base.includes( `${ selector}{` ), `${ selector } is defined above the section` );
            assert.ok( section.includes( selector ), `${ selector } is extended in the section` );
        }
        // The last section of the file: a rule added after it would sit between the base rules and their extensions.
        assert.equal( stylesheet.indexOf( "/* ====", stylesheet.indexOf( SECTION_TITLE ) ), -1 );
    } );

    it( "reads only tokens the framework defines, a fallback stands in for, or a component takes as its input", () => {
        const themes = [ "ti-framework.css", "ti-theme-daylight.css", "ti-theme-black-glass.css" ].map( read ).join( "\n" );
        const defined = new Set( [ ...themes.matchAll( /(--[\w-]+)\s*:/g ) ].map( ( match ) => match[ 1 ] ) );
        const unresolved = [ ...section.matchAll( /var\(\s*(--[\w-]+)\s*(,)?/g ) ]
            .filter( ( match ) => !match[ 2 ] && !defined.has( match[ 1 ] ) && !COMPONENT_INPUTS.has( match[ 1 ] ) )
            .map( ( match ) => match[ 1 ] );
        assert.deepEqual( [ ...new Set( unresolved ) ], [] );
    } );

    it( "repeats no rule the stylesheet already has", () => {
        // .ti-sr-only and .ti-spacer arrived twice, word for word; a second copy would let the two drift apart.
        const above = new Set( rules( base ) );
        assert.deepEqual( rules( section ).filter( ( rule ) => above.has( rule ) ), [] );
    } );

    it( "names no application, in its rules or its comments", () => {
        const text = stylesheet.slice( sectionStart );
        assert.doesNotMatch( text, /competence|my evaluation|cycle setup/i );
        assert.doesNotMatch( text, /[Ѐ-ӿ]/, "no application's own labels" );
    } );

} );

/*
	String Kit

	Copyright (c) 2014 - 2026 Cédric Ronvel

	The MIT License (MIT)

	Permission is hereby granted, free of charge, to any person obtaining a copy
	of this software and associated documentation files (the "Software"), to deal
	in the Software without restriction, including without limitation the rights
	to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
	copies of the Software, and to permit persons to whom the Software is
	furnished to do so, subject to the following conditions:

	The above copyright notice and this permission notice shall be included in all
	copies or substantial portions of the Software.

	THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
	IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
	FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
	AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
	LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
	OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
	SOFTWARE.
*/

"use strict" ;



/*
	Aho-Corasick multi-search, based on a state-machine.
*/

// See also https://github.com/BrunoRB/ahocorasick

function MultiSearch( params = {} ) {
	this.tokenizer = params.tokenizer || this.defaultTokenizer ;

	this.nextStateBranches = [ {} ] ;
	this.nextStateOnFailure = [ 0 ] ;
	this.stateOutputs = [ [] ] ;

	if ( params.searchItems ) { this.addSearchItems( params.searchItems ) ; }
}

module.exports = MultiSearch ;



MultiSearch.prototype.defaultTokenizer = function( str ) {
	// Array.from() should be unicode-aware
	return Array.from( str ) ;
} ;



MultiSearch.prototype.addSearchItems = function( searchItems ) {
	for ( let searchItem of searchItems ) {
		this.addSearchItem( searchItem , true ) ;
	}

	this._afterInsertion() ;
} ;



MultiSearch.prototype.addSearchItem = function( searchItem , noAfterInsertion = false ) {
	const tokens = this.tokenizer( searchItem ) ;
	let state = 0 ;

	console.log( "add search item tokens:" , tokens ) ;

	for ( let token of tokens ) {
		if ( this.nextStateBranches[ state ] && Object.hasOwn( this.nextStateBranches[ state ] , token ) ) {
			state = this.nextStateBranches[ state ][ token ] ;
		}
		else {
			const nextState = this.nextStateBranches.length ;
			this.nextStateBranches[ state ][ token ] = nextState ;
			this.nextStateBranches[ nextState ] = {} ;
			state = nextState ;
			this.stateOutputs[ nextState ] = [] ;
		}
	}

	this.stateOutputs[ state ].push( searchItem ) ;
	console.log( "after insertion: " , this.nextStateBranches , this.stateOutputs ) ;

	if ( ! noAfterInsertion ) { this._afterInsertion() ; }
} ;



// After each insertion, redo this...
MultiSearch.prototype._afterInsertion = function() {
	console.log( "_afterInsertion" ) ;
	let state = 0 ;
	this.nextStateOnFailure = [ 0 ] ;
	const pendingStates = [] ;

	// failure[state] = 0 for all states of depth 1 (the ones from which the 0 state can transition to)
	for ( let token of Object.keys( this.nextStateBranches[ 0 ] ) ) {
		state = this.nextStateBranches[ 0 ][ token ] ;
		this.nextStateOnFailure[ state ] = 0 ;
		pendingStates.push( state ) ;
	}

	for ( let index = 0 ; index < pendingStates.length ; index ++ ) {
		let currentPendingStates = pendingStates[ index ] ;

		for ( let token in this.nextStateBranches[ currentPendingStates ] ) {
			let nextState = this.nextStateBranches[ currentPendingStates ][ token ] ;
			pendingStates.push( nextState ) ;

			state = this.nextStateOnFailure[ currentPendingStates ] ;

			while ( state > 0 && ! Object.hasOwn( this.nextStateBranches[ state ] , token ) ) {
				state = this.nextStateOnFailure[ state ] ;
			}

			if ( Object.hasOwn( this.nextStateBranches[ state ] , token ) ) {
				let fallbackState = this.nextStateBranches[ state ][ token ] ;
				this.nextStateOnFailure[ nextState ] = fallbackState ;
				this.stateOutputs[ nextState ].push( ... this.stateOutputs[ fallbackState ] ) ;
			}
			else {
				this.nextStateOnFailure[ nextState ] = 0 ;
			}
		}
	}
} ;



MultiSearch.prototype.search = function( str ) {
	const tokens = this.tokenizer( str ) ;

	let state = 0 ;
	let results = [] ;

	for ( let index = 0 ; index < tokens.length ; index ++ ) {
		let token = tokens[ index ] ;

		// Test multiple fallbacks
		while ( state > 0 && ! Object.hasOwn( this.nextStateBranches[ state ] , token ) ) {
			state = this.nextStateOnFailure[ state ] ;
		}

		if ( ! Object.hasOwn( this.nextStateBranches[ state ] , token ) ) {
			continue ;
		}

		state = this.nextStateBranches[ state ][ token ] ;

		if ( this.stateOutputs[ state ].length ) {
			results.push( { end: index , matches: [ ... this.stateOutputs[ state ] ] } ) ;
		}
	}

	return results ;
} ;


import XCTest

/// The main things people do, on sample data.
@MainActor
final class PushUITests: XCTestCase {
	private var app: XCUIApplication!

	override func setUp() async throws {
		continueAfterFailure = false
		app = XCUIApplication()
		app.launchArguments = ["-sampleData"]
		app.launch()
	}

	func testRateACardAndUndo() {
		app.cells["Due"].tap()
		let question = app.textViews["question"]
		XCTAssert(question.waitForExistence(timeout: 5))
		let first = question.value as? String

		app.textViews["guess"].tap()
		app.typeText("A guess")
		app.buttons["toggleAnswer"].tap()
		app.buttons["good"].tap()
		XCTAssert(app.buttons["Undo"].waitForExistence(timeout: 5))
		XCTAssertNotEqual(question.value as? String, first)
		XCTAssert(app.staticTexts["3 left"].exists)

		app.buttons["Undo"].tap()
		XCTAssert(app.staticTexts["4 left"].waitForExistence(timeout: 5))
		XCTAssertEqual(question.value as? String, first)
		XCTAssertEqual(app.textViews["guess"].value as? String, "A guess")
		XCTAssert(app.textViews["answer"].exists)
	}

	func testDoubleTappingARatingRatesOneCard() {
		app.cells["Due"].tap()
		let answer = app.textViews["answer"]
		// The next card has no answer, so it can be rated right away.
		app.navigationBars.buttons["Queue"].tap()
		app.cells.element(boundBy: 1).tap()
		app.buttons["toggleAnswer"].tap()
		// Puts the cursor at the end.
		answer.coordinate(withNormalizedOffset: CGVector(dx: 0.95, dy: 0.5)).tap()
		XCTAssert(app.keyboards.firstMatch.waitForExistence(timeout: 5))
		app.typeText(String(repeating: XCUIKeyboardKey.delete.rawValue, count: 40))
		app.navigationBars.buttons["Done"].tap()
		app.navigationBars.buttons["Queue"].tap()
		app.cells.element(boundBy: 0).tap()

		app.buttons["toggleAnswer"].tap()
		app.buttons["good"].doubleTap()
		XCTAssert(app.staticTexts["3 left"].waitForExistence(timeout: 5))
		XCTAssertFalse(app.staticTexts["2 left"].waitForExistence(timeout: 1))
	}

	func testDoubleTappingNewMakesOneCollection() {
		app.terminate()
		app.launchArguments = ["-emptySampleData", "-slow"]
		app.launch()
		app.buttons["Collections"].tap()
		let new = app.navigationBars.buttons["New collection"]
		XCTAssert(new.waitForExistence(timeout: 5))
		new.doubleTap()
		let back = app.navigationBars.buttons["Collections"]
		XCTAssert(back.waitForExistence(timeout: 10))
		back.tap()
		XCTAssert(app.navigationBars.staticTexts["Collections"].waitForExistence(timeout: 5))
		XCTAssertEqual(app.cells.count, 1)
	}

	func testAddAndEditACard() {
		app.buttons["Collections"].tap()
		app.cells.matching(label: "Biology").tap()
		app.cells["newCard"].firstMatch.tap()

		XCTAssert(app.keyboards.firstMatch.waitForExistence(timeout: 5))
		app.typeText("What is osmosis?\n")
		app.typeText("Water moving across a membrane")
		app.navigationBars.buttons["Done"].tap()

		let card = app.cells.matching(label: "What is osmosis?, Water moving across a membrane")
		XCTAssert(card.waitForExistence(timeout: 5))

		card.tap()
		XCTAssert(app.keyboards.firstMatch.waitForExistence(timeout: 5))
		app.textViews.matching(value: "Water moving across a membrane").tap()
		app.typeText("!")
		app.navigationBars.buttons["Done"].tap()
		XCTAssert(app.cells.matching(label: "!").waitForExistence(timeout: 5))
	}

	func testOpenACardFromSearch() {
		app.buttons["Search"].tap()
		app.searchFields.firstMatch.tap()
		app.typeText("allele")
		let result = app.cells.matching(label: "What is an allele?")
		XCTAssert(result.waitForExistence(timeout: 5))
		result.tap()

		// Only the selected card has buttons.
		XCTAssert(app.navigationBars.buttons["Collection actions"].waitForExistence(timeout: 5))
		XCTAssert(app.textViews.matching(value: "What is an allele?").exists)
		XCTAssert(app.buttons["reps"].exists)
		XCTAssertFalse(app.keyboards.firstMatch.exists)
	}

	func testOpenACollectionFromACardTwice() {
		app.cells["Due"].tap()
		for _ in 0..<2 {
			app.buttons["location"].tap()
			let actions = app.navigationBars.buttons["Collection actions"]
			XCTAssert(actions.waitForExistence(timeout: 5))
			XCTAssert(app.buttons["reps"].waitForExistence(timeout: 5))
			app.navigationBars.buttons["Due"].tap()
			XCTAssert(app.buttons["location"].waitForExistence(timeout: 5))
		}
	}

	func testMoveToACollectionFoundBySearching() {
		app.buttons["Collections"].tap()
		app.cells.matching(label: "Biology").tap()
		app.buttons["Collection actions"].tap()
		app.buttons["Move"].tap()
		app.searchFields.firstMatch.tap()
		app.typeText("Music")
		app.cells.matching(label: "Music theory").tap()
		let move = app.navigationBars.buttons["Move"]
		move.tap()
		XCTAssert(move.waitForNonExistence(timeout: 5))
	}

	func testSwipeToFlagAndDeleteACard() {
		app.buttons["Collections"].tap()
		app.cells.matching(label: "Biology").tap()
		let card = app.cells.matching(label: "What happens in G1 phase?")
		XCTAssert(card.waitForExistence(timeout: 5))
		swipe(card, toShow: "Flag").tap()
		let flagged = NSPredicate(format: "label CONTAINS 'Flagged'")
		wait(for: [expectation(for: flagged, evaluatedWith: card)], timeout: 5)

		swipe(card, toShow: "Unflag")
		app.buttons["Delete"].tap()
		app.alerts.buttons["Delete"].tap()
		XCTAssert(card.waitForNonExistence(timeout: 5))
	}

	func testUndoUnflaggingInTheFlaggedQueue() {
		app.cells["Flagged"].tap()
		app.buttons["Queue"].firstMatch.tap()
		let card = app.cells.matching(label: "What do ribosomes make?")
		XCTAssert(card.waitForExistence(timeout: 5))
		swipe(card, toShow: "Unflag").tap()
		XCTAssert(card.waitForNonExistence(timeout: 5))
		app.buttons["Undo"].tap()
		XCTAssert(card.waitForExistence(timeout: 5))
	}

	func testSwipeToDeleteASection() {
		app.buttons["Collections"].tap()
		app.cells.matching(label: "Biology").tap()
		app.buttons["Collection actions"].tap()
		app.buttons["Edit sections"].tap()
		let names = app.textFields.matching(identifier: "sectionName")
		XCTAssert(names.firstMatch.waitForExistence(timeout: 5))
		let count = names.count
		swipe(names.firstMatch, toShow: "Delete").tap()
		app.alerts.buttons["Delete"].tap()
		XCTAssert(names.element(boundBy: count - 1).waitForNonExistence(timeout: 5))
	}

	/// Swipes a row until its buttons show. On a slow machine, a swipe can be
	/// missed.
	@discardableResult
	private func swipe(_ row: XCUIElement, toShow name: String) -> XCUIElement {
		let button = app.buttons[name]
		for _ in 0..<3 {
			row.swipeLeft()
			if button.waitForExistence(timeout: 5) { break }
		}
		return button
	}
}

extension XCUIElementQuery {
	fileprivate func matching(label: String) -> XCUIElement {
		matching(NSPredicate(format: "label CONTAINS %@", label)).firstMatch
	}

	fileprivate func matching(value: String) -> XCUIElement {
		matching(NSPredicate(format: "value == %@", value)).firstMatch
	}
}

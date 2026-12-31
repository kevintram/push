import Testing
import UIKit

@testable import Push

@MainActor
struct CardButtonsTests {
	/// A chip that doesn't fit is cut short.
	@Test(arguments: [375.0, 390, 440])
	func theDetailsFitOnEveryPhone(width: Double) {
		let (session, _) = Session.sample()
		let card = Card(
			id: "card", creationTime: 0, collectionID: "collection", prompt: "", answer: "",
			stability: 4000, dueDate: CalendarDate("2038-12-28"), repCount: 128)

		let screen = UIViewController()
		screen.view.frame.size = CGSize(width: width, height: 800)
		let buttons = CardButtons(
			session: session, screen: screen, actions: CardActions(session: session, screen: screen)
		)
		buttons.show(card)
		let size = buttons.systemLayoutSizeFitting(UIView.layoutFittingCompressedSize)
		#expect(size.width <= width - 40)
	}
}

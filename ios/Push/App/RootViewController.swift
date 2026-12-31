import UIKit

/// Shows the sign-in screen or the app, depending on who is signed in.
final class RootViewController: UIViewController {
	private enum Screen: Equatable { case loading, signIn, app }

	private let account: any Account
	private var screen: Screen?
	private var content: UIViewController?

	init(account: any Account) {
		self.account = account
		super.init(nibName: nil, bundle: nil)
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	override func viewDidLoad() {
		super.viewDidLoad()
		view.backgroundColor = .surface
	}

	// UIKit calls this again whenever something observable it reads changes.
	override func updateProperties() {
		super.updateProperties()

		switch account.status {
		case .loading:
			show(.loading) { LoadingViewController(connection: account.connection) }
		case .signedOut:
			show(.signIn) { account.makeSignInScreen() }
		case .signedIn(let backend):
			show(.app) {
				TabsViewController(session: Session(account: account, backend: backend))
			}
		}
	}

	/// Opens the Study tab, for the daily reminder.
	func showStudy() {
		guard let tabs = content as? TabsViewController else { return }
		tabs.showStudy()
	}

	private func show(_ screen: Screen, _ make: () -> UIViewController) {
		guard screen != self.screen else { return }
		self.screen = screen

		// Anything still open belongs to the screen that is going away.
		dismiss(animated: false)
		content?.willMove(toParent: nil)
		content?.view.removeFromSuperview()
		content?.removeFromParent()

		let next = make()
		addChild(next)
		next.view.frame = view.bounds
		next.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
		view.addSubview(next.view)
		next.didMove(toParent: self)
		content = next
	}
}

private final class LoadingViewController: UIViewController {
	private let connection: Connection

	init(connection: Connection) {
		self.connection = connection
		super.init(nibName: nil, bundle: nil)
	}

	@available(*, unavailable)
	required init?(coder: NSCoder) { fatalError() }

	override func updateProperties() {
		super.updateProperties()
		contentUnavailableConfiguration =
			connection.isOnline
			? UIContentUnavailableConfiguration.loading()
			: .offline("Your cards will load when you’re back online.")
	}
}

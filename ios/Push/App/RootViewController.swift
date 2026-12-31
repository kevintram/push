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
		view.backgroundColor = .systemBackground
	}

	// UIKit calls this again whenever something observable it reads changes.
	override func updateProperties() {
		super.updateProperties()

		switch account.status {
		case .loading:
			show(.loading) { LoadingViewController() }
		case .signedOut:
			show(.signIn) { account.makeSignInScreen() }
		case .signedIn(let backend):
			show(.app) {
				UINavigationController(
					rootViewController: CollectionsViewController(backend: backend))
			}
		}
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
	override func viewDidLoad() {
		super.viewDidLoad()
		contentUnavailableConfiguration = UIContentUnavailableConfiguration.loading()
	}
}

import UIKit

extension UIView {
	/// Adds a view that covers this one, less some space around it.
	func addFilling(_ view: UIView, insets: NSDirectionalEdgeInsets = .zero) {
		addSubview(view)
		view.translatesAutoresizingMaskIntoConstraints = false
		NSLayoutConstraint.activate([
			view.topAnchor.constraint(equalTo: topAnchor, constant: insets.top),
			view.leadingAnchor.constraint(equalTo: leadingAnchor, constant: insets.leading),
			view.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -insets.trailing),
			view.bottomAnchor.constraint(equalTo: bottomAnchor, constant: -insets.bottom),
		])
	}
}

extension UIViewController {
	/// Does something when the user leaves this screen, but not when they start
	/// to swipe back and then let go. Call this from `viewWillDisappear`.
	func whenLeaving(_ action: @escaping () -> Void) {
		guard let transitionCoordinator, transitionCoordinator.isInteractive else {
			return action()
		}
		transitionCoordinator.notifyWhenInteractionChanges { if !$0.isCancelled { action() } }
	}
}

extension UIStackView {
	convenience init(
		_ axis: NSLayoutConstraint.Axis, spacing: CGFloat = 0, alignment: Alignment = .fill,
		_ views: [UIView] = []
	) {
		self.init(arrangedSubviews: views)
		self.axis = axis
		self.spacing = spacing
		self.alignment = alignment
	}
}
